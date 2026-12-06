import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { storyIds } from '../journeys/coverage.mjs';
import { repoRoot } from '../story/story.mjs';

const origin = 'http://boards.invalid';
const require = createRequire(path.join(repoRoot, 'ui/package.json'));
const localCdn = {
  'https://cdn.jsdelivr.net/npm/@babel/standalone@7.29.0/babel.min.js': '@babel/standalone/babel.min.js',
};

// Boards load Babel from a CDN and Inter from Google Fonts; the render serves
// Babel from node_modules, stubs the font CSS and refuses every other request.
// page.route misses WebSockets, service workers, preconnects and WebRTC, so
// those are blocked on the context and at launch: no hostname resolves, every
// connection goes to a dead proxy, and RTCPeerConnection does not exist.
const offlineArgs = [
  '--host-resolver-rules=MAP * ~NOTFOUND',
  '--proxy-server=0.0.0.0:0',
  '--proxy-bypass-list=<-loopback>',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--webrtc-ip-handling-policy=disable_non_proxied_udp',
];

// GPU and partial rasterisation vary antialiased edges by a pixel between runs.
const deterministicArgs = ['--disable-gpu', '--disable-gpu-rasterization', '--disable-partial-raster', '--disable-skia-runtime-opts'];

function disableWebRtc() {
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection'])
    Object.defineProperty(window, name, {
      value: class {
        constructor() {
          throw new Error('WebRTC is disabled in the offline board render');
        }
      },
    });
}

async function offline(context, boardsDir, refuse, stubWebRtc) {
  if (stubWebRtc) await context.addInitScript(disableWebRtc);
  await context.routeWebSocket(/.*/, ws => ws.close());
  await context.route('**/*', route => {
    const url = route.request().url();
    if (localCdn[url])
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(require.resolve(localCdn[url])) });
    if (url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({ contentType: 'text/css', body: '' });
    if (url.startsWith(`${origin}/`)) {
      const file = path.join(boardsDir, path.basename(new URL(url).pathname));
      return route.fulfill({ path: file });
    }
    refuse(url);
    return route.abort();
  });
}

export async function withBoardPage(boardsDir, use, { launchArgs = [], stubWebRtc = true } = {}) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
    args: [...offlineArgs, ...deterministicArgs, ...launchArgs],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1200 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
    });
    // A board that needs anything beyond its own files, Babel and the font
    // renders wrong or not at all; fail as soon as a request is refused.
    let refuse;
    const refused = new Promise((_, reject) => {
      refuse = url => reject(new Error(`board requested a resource the offline render refuses: ${url}`));
    });
    refused.catch(() => {});
    await offline(context, boardsDir, refuse, stubWebRtc);
    return await use(await context.newPage(), board => `${origin}/${board}`, refused);
  } finally {
    await browser.close();
  }
}

// Board names, anchors, story ids and steps become file names, paths and CSS
// selectors in the render.
const boardName = /^[A-Za-z0-9]+\.dc\.html$/;
const anchorName = /^[a-z0-9-]+$/;
const storyId = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const stepName = /^(_story|[a-z0-9-]+)$/;

export function designLink(markdown, id) {
  const match = /^Design:\s*\[([^\]]+)\]\(([^)#]+)#([^)]+)\)/m.exec(markdown);
  if (!match) return undefined;
  const board = path.basename(match[2]);
  const anchor = match[3];
  if (!boardName.test(board)) throw new Error(`${id}: design board ${board} must match ${boardName}`);
  if (!anchorName.test(anchor)) throw new Error(`${id}: design anchor ${anchor} must match ${anchorName}`);
  return { label: match[1], board, anchor };
}

export function inside(out, file) {
  const target = path.resolve(out, file);
  if (!target.startsWith(`${path.resolve(out)}${path.sep}`)) throw new Error(`${file} resolves outside ${out}`);
  return target;
}

export const themes = {
  light: board => board,
  dark: board => board.replace(/\.dc\.html$/, 'Dark.dc.html'),
};

// Each board frame is drawn at one design viewport, told apart by its width.
// Mobile first: the phone frame is the primary design and the larger sizes
// derive from it.
export const designViewports = { phone: 390, foldable: 690, tablet: 820, desktop: 1280 };

// A story's Design anchor marks its phone frame; each frame carries the anchor
// suffixed with its viewport.
export const viewportAnchor = (anchor, viewport) => `${anchor}-${viewport}`;

export function designTarget(out, { id, step }, theme, viewport) {
  if (!storyId.test(id)) throw new Error(`story ${id} must match ${storyId}`);
  if (!stepName.test(step)) throw new Error(`${id}: step ${step} must match ${stepName}`);
  if (!themes[theme]) throw new Error(`${id}: unknown theme ${theme}`);
  if (!designViewports[viewport]) throw new Error(`${id}: unknown design viewport ${viewport}`);
  return inside(out, `${id}/design/${step}.${theme}.${viewport}.png`);
}

// Each story has a top-level frame (`_story`) and a frame with its drawer or
// popover open (`detail`), at every design viewport.
export const designSteps = { _story: '', detail: '-detail' };

export function storyDesigns(root) {
  return storyIds(root).flatMap(id => {
    const link = designLink(readFileSync(path.join(root, 'docs/stories', `${id}.md`), 'utf8'), id);
    if (!link) return [];
    return Object.entries(designSteps).flatMap(([step, suffix]) =>
      Object.keys(designViewports).map(viewport => ({
        id,
        step,
        board: link.board,
        anchor: viewportAnchor(`${link.anchor}${suffix}`, viewport),
        viewport,
      })),
    );
  });
}

async function frameAt(page, url, anchor, refused) {
  if (page.url() !== url) await page.goto(url);
  // Anchors are empty marker spans, possibly several in a row; the board
  // frame is the first following sibling that is not one.
  const frame = page.locator(`[id="${anchor}"] ~ :not(span[id]:empty)`).first();
  const found = frame.waitFor({ timeout: 15_000 }).catch(() => {
    throw new Error(`${path.basename(new URL(url).pathname)} has no frame #${anchor}`);
  });
  await Promise.race([found, refused]);
  await page.evaluate(() => document.fonts.ready);
  return frame;
}

export async function renderDesigns(boardsDir, out, designs) {
  for (const design of designs) {
    if (!boardName.test(design.board)) throw new Error(`${design.id}: design board ${design.board} must match ${boardName}`);
    if (!anchorName.test(design.anchor)) throw new Error(`${design.id}: design anchor ${design.anchor} must match ${anchorName}`);
  }
  return withBoardPage(boardsDir, async (page, urlOf, refused) => {
    // One page per theme keeps each board loaded across its consecutive frames.
    const pages = { light: page, dark: await page.context().newPage() };
    const written = [];
    for (const design of designs)
      for (const [theme, boardOf] of Object.entries(themes)) {
        const frame = await frameAt(pages[theme], urlOf(boardOf(design.board)), design.anchor, refused);
        const { width } = await frame.boundingBox();
        const viewport = Object.keys(designViewports).find(name => designViewports[name] === Math.round(width));
        if (!viewport) throw new Error(`${design.id}: ${theme} frame is ${width}px wide, not a design viewport`);
        if (design.viewport && design.viewport !== viewport)
          throw new Error(`${design.id}: ${theme} frame #${design.anchor} is ${viewport}, not ${design.viewport}`);
        const target = designTarget(out, design, theme, viewport);
        mkdirSync(path.dirname(target), { recursive: true });
        await frame.screenshot({ path: target, animations: 'disabled' });
        written.push(target);
      }
    return written;
  });
}

export function renderBoards(boardsDir, shots) {
  return withBoardPage(boardsDir, async (page, urlOf, refused) => {
    for (const { board, anchor, target } of shots) {
      const frame = await frameAt(page, urlOf(board), anchor, refused);
      await frame.screenshot({ path: target });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const out = path.join(repoRoot, 'docs/journeys');
  const written = await renderDesigns(path.join(repoRoot, 'docs/design/boards'), out, storyDesigns(repoRoot));
  console.log(`rendered ${written.length} designs to ${out}`);
}
