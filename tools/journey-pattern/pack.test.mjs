import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import { pack } from './pack.mjs';

const cleanup = [];
after(() => {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});

function repoFixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'pack-'));
  cleanup.push(root);
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  put('docs/stories/accounts/sign-in.md', '# Sign in');
  put('docs/wireframes/accounts/sign-in/empty.txt', '+--+');
  for (const file of ['steps', 'chrome', 'coverage', 'gates', 'retired']) put(`journeys/${file}.json`, '{}');
  for (const file of ['journey-pattern/check.mjs', 'journeys/compare.mjs', 'journeys/png.mjs']) put(`tools/${file}`, '');
  return { root, put };
}

it('packs the shared inputs and the pattern package, without tests', () => {
  const { root, put } = repoFixture();
  put('tools/journey-pattern/check.test.mjs', '');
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

it('fails on a missing input, except the retiring coverage.json', () => {
  const { root } = repoFixture();
  rmSync(path.join(root, 'journeys/coverage.json'));
  const [inputs] = pack(root, path.join(root, 'out'));
  assert.ok(!existsSync(path.join(inputs, 'journeys/coverage.json')));
  rmSync(path.join(root, 'journeys/gates.json'));
  assert.throws(() => pack(root, path.join(root, 'out')), /journeys\/gates\.json is missing/);
  rmSync(path.join(root, 'docs/wireframes'), { recursive: true });
  assert.throws(() => pack(root, path.join(root, 'out')), /docs\/wireframes is missing/);
});
