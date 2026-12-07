import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { accept, check, formatManifest, hashOf, load } from './design-boards.mjs';

const board = '<span id="sign-in"></span>';
const dark = '<dc-import name="SignIn" theme="dark"></dc-import>';
const story = 'Design: [SignIn](../../design/boards/SignIn.dc.html#sign-in)\n';
const fixture = overrides => {
  const boards = { 'SignIn.dc.html': board, 'SignInDark.dc.html': dark };
  return {
    boards,
    stories: { 'docs/stories/accounts/sign-in.md': story },
    readme: '`SignIn.dc.html`, `SignInDark.dc.html`',
    manifest: formatManifest(Object.entries(boards).map(([name, text]) => [name, hashOf(text)])),
    ...overrides,
  };
};

test('a consistent board set passes', () => {
  assert.deepEqual(check(fixture()), []);
});

test('a missing anchor fails', () => {
  const stories = { 'docs/stories/accounts/sign-in.md': story.replace('#sign-in', '#sign-out') };
  assert.match(check(fixture({ stories })).join('\n'), /no anchor #sign-out/);
});

test('a missing dark pair fails', () => {
  const input = fixture();
  delete input.boards['SignInDark.dc.html'];
  assert.match(check(input).join('\n'), /missing dark pair SignInDark/);
});

test('a changed board fails until accepted', () => {
  const input = fixture();
  input.boards['SignIn.dc.html'] += '<p>changed</p>';
  assert.match(check(input).join('\n'), /SignIn.dc.html: this board changed/);
});

test('an anchor must be a whole id attribute', () => {
  const boards = { 'SignIn.dc.html': '<span data-id="sign-in"></span>', 'SignInDark.dc.html': dark };
  const manifest = formatManifest(Object.entries(boards).map(([n, text]) => [n, hashOf(text)]));
  assert.match(check(fixture({ boards, manifest })).join('\n'), /no anchor #sign-in/);
});

test('a Design link must resolve to the board from the story file', () => {
  const stories = {
    'docs/stories/accounts/sign-in.md': story.replace('../../design/', '../design/'),
  };
  assert.match(check(fixture({ stories })).join('\n'), /missing board \.\.\/design\/boards/);
});

test('a changed font fails until accepted, even where the text decoding of its bytes is unchanged', () => {
  const root = mkdtempSync(join(tmpdir(), 'design-boards-'));
  try {
    const put = (file, data) => {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), data);
    };
    put('docs/design/boards/SignIn.dc.html', board);
    put('docs/design/boards/SignInDark.dc.html', dark);
    put('docs/design/boards/Inter.woff2', Buffer.from([0x77, 0x4f, 0xff]));
    put('docs/design/README.md', '`SignIn.dc.html`, `SignInDark.dc.html`');
    put('docs/stories/accounts/sign-in.md', story);
    accept(root, ['SignIn.dc.html', 'SignInDark.dc.html', 'Inter.woff2']);
    assert.deepEqual(check(load(root)), []);
    put('docs/design/boards/Inter.woff2', Buffer.from([0x77, 0x4f, 0xfe]));
    assert.match(check(load(root)).join('\n'), /Inter.woff2: this board changed/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
