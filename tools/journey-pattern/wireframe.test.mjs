import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import { cleanLines, columnsOf, renderWireframe, staleWireframes } from './wireframe.mjs';

const cleanup = [];
after(() => {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});

const frame = '+--------+\n| <Sign> |\n+--------+\n';

it('renders each line as escaped monospace text sized to the frame', () => {
  const svg = renderWireframe(frame);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="108" height="78"/);
  assert.match(svg, /<text x="12" y="44" xml:space="preserve">\| &lt;Sign&gt; \|<\/text>/);
  assert.equal(svg.match(/<text /g).length, 3);
});

it('renders the same bytes for the same text, whatever the line endings', () => {
  assert.equal(renderWireframe(frame), renderWireframe(frame.replace(/\n/g, '\r\n')));
  assert.equal(renderWireframe(frame), renderWireframe(frame.replace(/\n/g, '\r')));
});

it('treats a lone CR as a line break', () => {
  assert.deepEqual(cleanLines('a\rb\r\nc'), ['a', 'b', 'c']);
});

it('expands tabs to the next 4-column stop', () => {
  assert.deepEqual(cleanLines('\tx\nab\tc\n日\tz'), ['    x', 'ab  c', '日  z']);
});

it('replaces control characters XML cannot carry', () => {
  assert.deepEqual(cleanLines('a\u0000b\u0007c\u001bd'), ['a\ufffdb\ufffdc\ufffdd']);
  assert.doesNotMatch(renderWireframe('a\u0000b'), /[\u0000-\u0008]/);
});

it('escapes markup characters and leaves quotes as text', () => {
  const svg = renderWireframe(`| "A" & 'B' <C> |`);
  assert.match(svg, /<text [^>]*>\| "A" &amp; 'B' &lt;C&gt; \|<\/text>/);
});

it('counts wide characters as two columns', () => {
  assert.equal(columnsOf('ab'), 2);
  assert.equal(columnsOf('●░'), 2);
  assert.equal(columnsOf('日本'), 4);
  assert.equal(columnsOf('🙂'), 2);
  assert.match(renderWireframe('日本'), /width="58"/);
});

it('reports missing and stale SVGs and accepts fresh ones', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'wireframes-'));
  cleanup.push(root);
  const dir = path.join(root, 'docs/wireframes/accounts/sign-in');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'empty.txt'), frame);
  writeFileSync(path.join(dir, 'README.md'), '# notes');
  assert.deepEqual(staleWireframes(root), [
    'docs/wireframes/accounts/sign-in/empty.svg: stale generated SVG (missing or out of date); run npm run wireframes',
  ]);
  writeFileSync(path.join(dir, 'empty.svg'), renderWireframe(frame));
  assert.deepEqual(staleWireframes(root), []);
  writeFileSync(path.join(dir, 'empty.txt'), `${frame}| more  |\n`);
  assert.deepEqual(staleWireframes(root), [
    'docs/wireframes/accounts/sign-in/empty.svg: stale generated SVG (missing or out of date); run npm run wireframes',
  ]);
});
