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
// Babel from node_modules, drops the font and refuses every other request.
// page.route misses WebSockets and service workers, so those are blocked on
// the context, and DNS resolves nothing as a backstop.
async function offline(context, boardsDir, refuseScript) {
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
    if (route.request().resourceType() === 'script') refuseScript(url);
    return route.abort();
  });
}

export async function withBoardPage(boardsDir, use, { launchArgs = [] } = {}) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND', ...launchArgs],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1200 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
    });
    // A refused script would otherwise leave the board blank until the
    // locator times out; fail the render as soon as one is refused.
    let refuseScript;
    const refused = new Promise((_, reject) => {
      refuseScript = url => reject(new Error(`board requested a script the offline render refuses: ${url}`));
    });
    refused.catch(() => {});
    await offline(context, boardsDir, refuseScript);
    return await use(await context.newPage(), board => `${origin}/${board}`, refused);
  } finally {
    await browser.close();
  }
}

export function renderBoards(boardsDir, shots) {
  return withBoardPage(boardsDir, async (page, urlOf, refused) => {
    for (const { board, anchor, target } of shots) {
      await page.goto(urlOf(board));
      // Anchors are empty marker spans, possibly several in a row; the board
      // frame is the first following sibling that is not one.
      const frame = page.locator(`[id="${anchor}"] ~ :not(span[id]:empty)`).first();
      await Promise.race([frame.waitFor(), refused]);
      await page.evaluate(() => document.fonts.ready);
      await frame.screenshot({ path: target });
    }
  });
}
