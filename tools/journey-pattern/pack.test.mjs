import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { pack } from './pack.mjs';

function repoFixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'pack-'));
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', '# Sign in');
  put('journeys/steps.json', '{}');
  return { root, put };
}

it('packs the shared inputs and the pattern package, without tests', () => {
  const { root, put } = repoFixture();
  put('journeys/chrome.json', '{}');
  put('tools/journey-pattern/check.mjs', '');
  put('tools/journey-pattern/check.test.mjs', '');
  put('tools/journeys/compare.mjs', '');
  put('tools/journeys/png.mjs', '');
  put('tools/journeys/approve.mjs', '');
  const out = path.join(root, 'out');
  const [inputs, pattern] = pack(root, out);
  assert.ok(existsSync(path.join(inputs, 'docs/stories/accounts/sign-in.md')));
  assert.ok(existsSync(path.join(inputs, 'journeys/steps.json')));
  assert.ok(existsSync(path.join(inputs, 'journeys/chrome.json')));
  assert.ok(existsSync(path.join(pattern, 'tools/journey-pattern/check.mjs')));
  assert.ok(!existsSync(path.join(pattern, 'tools/journey-pattern/check.test.mjs')));
  assert.ok(existsSync(path.join(pattern, 'tools/journeys/compare.mjs')));
  assert.ok(!existsSync(path.join(pattern, 'tools/journeys/approve.mjs')));
});
