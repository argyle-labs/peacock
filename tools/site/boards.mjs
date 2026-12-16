import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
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
    args: [...offlineArgs, ...launchArgs],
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

export function renderBoards(boardsDir, shots) {
  return withBoardPage(boardsDir, async (page, urlOf, refused) => {
    for (const { board, anchor, target, viewport } of shots) {
      if (viewport && anchor) throw new Error(`${String(board)}: a shot takes either viewport or anchor, not both`);
      if (viewport) await page.setViewportSize(viewport);
      await Promise.race([page.goto(urlOf(board), { waitUntil: 'load', timeout: 15_000 }), refused]);
      // Anchors are empty marker elements, possibly several in a row; the board
      // frame is the first following sibling that is not one.
      const frame = viewport ? page : page.locator(`[id="${anchor}"] ~ :not([id]:empty) >> nth=0`);
      if (!viewport) await Promise.race([frame.waitFor(), refused]);
      await page.evaluate(() => document.fonts.ready);
      await frame.screenshot({ path: target });
    }
  });
}
