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
async function offline(page, boardsDir) {
  await page.route('**/*', route => {
    const url = route.request().url();
    if (localCdn[url])
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(require.resolve(localCdn[url])) });
    if (url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({ contentType: 'text/css', body: '' });
    if (url.startsWith(`${origin}/`)) {
      const file = path.join(boardsDir, path.basename(new URL(url).pathname));
      return route.fulfill({ path: file });
    }
    return route.abort();
  });
}

export async function renderBoards(boardsDir, shots) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
    await offline(page, boardsDir);
    for (const { board, anchor, target } of shots) {
      await page.goto(`${origin}/${board}`);
      // Anchors are empty marker spans, possibly several in a row; the board
      // frame is the first following sibling that is not one.
      const frame = page.locator(`[id="${anchor}"] ~ :not(span[id]:empty)`).first();
      await frame.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await frame.screenshot({ path: target });
    }
  } finally {
    await browser.close();
  }
}
