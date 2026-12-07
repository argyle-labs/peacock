import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseScope } from '../journey-pattern/check.mjs';
import { storyIds } from '../journeys/coverage.mjs';
import { repoRoot } from '../story/story.mjs';

const origin = 'http://boards.invalid';
const require = createRequire(path.join(repoRoot, 'ui/package.json'));
const localCdn = {
  'https://cdn.jsdelivr.net/npm/@babel/standalone@7.29.0/babel.min.js': '@babel/standalone/babel.min.js',
};

// Boards load Babel from a CDN; the render serves it from node_modules and
// refuses every request beyond that and the boards' own files.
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
    // A board that needs anything beyond its own files and Babel renders
    // wrong or not at all; fail as soon as a request is refused.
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

// `Design: [Board](…/Board.dc.html#anchor)`, optionally followed by
// ` · steps: a, b` naming the journey steps drawn in frames of their own.
export function designLink(markdown, id) {
  const match = /^Design:\s*\[([^\]]+)\]\(([^)#]+)#([^)]+)\)(?:\s*·\s*steps:\s*(.+))?/m.exec(markdown);
  if (!match) return undefined;
  const board = path.basename(match[2]);
  const anchor = match[3];
  const steps = match[4] ? match[4].split(',').map(step => step.trim()) : [];
  if (!boardName.test(board)) throw new Error(`${id}: design board ${board} must match ${boardName}`);
  if (!anchorName.test(anchor)) throw new Error(`${id}: design anchor ${anchor} must match ${anchorName}`);
  for (const step of steps) {
    if (!anchorName.test(step)) throw new Error(`${id}: design step ${step} must match ${anchorName}`);
    if (step in designSteps) throw new Error(`${id}: design step ${step} is reserved`);
  }
  const repeated = steps.find((step, at) => steps.indexOf(step) !== at);
  if (repeated) throw new Error(`${id}: design step ${repeated} is named twice`);
  return { label: match[1], board, anchor, steps };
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

export const viewportOfWidth = width =>
  Object.keys(designViewports).find(name => designViewports[name] === Math.round(width));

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
// popover open (`detail`), at every design viewport, plus a frame for each
// journey step its Design line names.
export const designSteps = { _story: '', detail: '-detail' };

export function storyDesigns(root) {
  const journeySteps = id => JSON.parse(readFileSync(path.join(root, 'journeys/steps.json'), 'utf8'))[id]?.steps ?? [];
  return storyIds(root).flatMap(id => {
    const markdown = readFileSync(path.join(root, 'docs/stories', `${id}.md`), 'utf8');
    const link = designLink(markdown, id);
    if (!link) return [];
    const mvp = parseScope(markdown).tier === 'mvp';
    const known = link.steps.length ? journeySteps(id) : [];
    for (const step of link.steps)
      if (!known.includes(step)) throw new Error(`${id}: design step ${step} is not one of the story's journey steps`);
    const steps = [...Object.entries(designSteps), ...link.steps.map(step => [step, `-${step}`])];
    return steps.flatMap(([step, suffix]) =>
      Object.keys(designViewports).map(viewport => ({
        id,
        step,
        board: link.board,
        anchor: viewportAnchor(`${link.anchor}${suffix}`, viewport),
        viewport,
        story: link.anchor,
        declared: link.steps.length > 0,
        mvp,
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

// Whether the board draws any frame for a story: an anchor followed by
// `<story>-…-<viewport>` frames. The story's own anchor is static markup in the
// same template as its frames, so once it is attached the frames are too.
async function storyDrawn(page, url, story, refused) {
  if (page.url() !== url) await page.goto(url);
  const found = page
    .locator(`[id="${story}"]`)
    .waitFor({ state: 'attached', timeout: 15_000 })
    .catch(() => {
      throw new Error(`${path.basename(new URL(url).pathname)} has no anchor #${story}`);
    });
  await Promise.race([found, refused]);
  return page.evaluate(
    ({ story, viewports }) =>
      [...document.querySelectorAll('[id]')].some(
        element => element.id.startsWith(`${story}-`) && viewports.some(viewport => element.id.endsWith(`-${viewport}`)),
      ),
    { story, viewports: Object.keys(designViewports) },
  );
}

// A board's list clips what does not fit above the frame's bottom or its
// navigation bar. A frame has to end on a block edge: no block may cross the
// clip, and no section heading may be left showing without its content.
function clippedBlock(frame) {
  const describe = block => block.textContent.trim().replace(/\s+/g, ' ').slice(0, 60);
  for (const list of frame.querySelectorAll('.list')) {
    const edge = list.getBoundingClientRect().bottom;
    for (const block of list.querySelectorAll(':scope > *, .item, .row')) {
      const { top, bottom, height } = block.getBoundingClientRect();
      if (height && top < edge - 1 && bottom > edge + 1) return describe(block);
    }
    for (const heading of list.querySelectorAll(':scope > .section')) {
      const content = heading.nextElementSibling;
      if (heading.getBoundingClientRect().bottom <= edge && content && content.getBoundingClientRect().top >= edge - 1)
        return describe(heading);
    }
  }
  return undefined;
}

// A later-tier story whose board has its anchor but no frames yet is design
// pending: with the designs gate at `warn` it is reported and skipped, at
// `fail` it fails the render. A story that is MVP, drawn, or declares step
// frames on its Design line fails on any missing frame whatever the gate.
export async function renderDesigns(boardsDir, out, designs, { gate = 'fail', warn = () => {} } = {}) {
  for (const design of designs) {
    if (!boardName.test(design.board)) throw new Error(`${design.id}: design board ${design.board} must match ${boardName}`);
    if (!anchorName.test(design.anchor)) throw new Error(`${design.id}: design anchor ${design.anchor} must match ${anchorName}`);
  }
  return withBoardPage(boardsDir, async (page, urlOf, refused) => {
    // One page per theme keeps each board loaded across its consecutive frames.
    const pages = { light: page, dark: await page.context().newPage() };
    const written = [];
    const pending = new Set();
    for (const design of designs)
      for (const [theme, boardOf] of Object.entries(themes)) {
        if (pending.has(design.id)) continue;
        if (design.story) {
          const url = urlOf(boardOf(design.board));
          if (!(await storyDrawn(pages[theme], url, design.story, refused))) {
            const reason = `${design.id}: design pending, ${boardOf(design.board)} has no frames for #${design.story}`;
            if (design.mvp || design.declared || gate !== 'warn') throw new Error(reason);
            warn(reason);
            pending.add(design.id);
            continue;
          }
          if (!(await pages[theme].locator(`[id="${design.anchor}"]`).count()))
            throw new Error(`${boardOf(design.board)} has no frame #${design.anchor}`);
        }
        const frame = await frameAt(pages[theme], urlOf(boardOf(design.board)), design.anchor, refused);
        const { width } = await frame.boundingBox();
        const viewport = viewportOfWidth(width);
        if (!viewport) throw new Error(`${design.id}: ${theme} frame is ${width}px wide, not a design viewport`);
        if (design.viewport && design.viewport !== viewport)
          throw new Error(`${design.id}: ${theme} frame #${design.anchor} is ${viewport}, not ${design.viewport}`);
        const cut = await frame.evaluate(clippedBlock);
        if (cut) throw new Error(`${design.id}: ${theme} frame #${design.anchor} cuts "${cut}" at the bottom of its list`);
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
  const gates = JSON.parse(readFileSync(path.join(repoRoot, 'journeys/gates.json'), 'utf8'));
  const written = await renderDesigns(path.join(repoRoot, 'docs/design/boards'), out, storyDesigns(repoRoot), {
    gate: gates.designs,
    warn: message => console.warn(`WARN ${message}`),
  });
  console.log(`rendered ${written.length} designs to ${out}`);
}
