import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { approvalPlan } from './approve.mjs';
import { CANVAS } from './compare.mjs';
import { encodePng } from './png.mjs';

const story = 'accounts/sign-in';
const screen = shade => {
  const data = Buffer.alloc(CANVAS.width * CANVAS.height * 4, shade);
  return encodePng({ width: CANVAS.width, height: CANVAS.height, data });
};

function capture(root, platform, { shade = 200, structure = true } = {}) {
  const dir = join(root, platform, story);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'empty.png'), screen(shade));
  if (structure) writeFileSync(join(dir, 'empty.json'), '[]');
}

const plan = (roots, required) =>
  approvalPlan({ story, steps: ['empty'], required, roots, destRoot: '/d' });

it('copies each required platform from whichever captures root holds it', () => {
  const web = mkdtempSync(join(tmpdir(), 'web-'));
  const ios = mkdtempSync(join(tmpdir(), 'ios-'));
  capture(web, 'web-phone');
  capture(ios, 'ios', { structure: false });
  const { failures, copies } = plan([web, ios], ['web-phone', 'ios']);
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => [copy.from, copy.to]),
    [
      [join(web, 'web-phone', story, 'empty.png'), `/d/web-phone/${story}/empty.png`],
      [join(ios, 'ios', story, 'empty.png'), `/d/ios/${story}/empty.png`],
    ],
  );
});

it('refuses a step that fails the comparison', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone', { shade: 255 });
  capture(root, 'ios', { shade: 0 });
  const { failures, copies } = plan([root], ['web-phone', 'ios']);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /web-phone vs ios 100\.00%/);
  assert.deepEqual(copies, []);
});

it('refuses a web step with no structure JSON', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone', { structure: false });
  const { failures, copies } = plan([root], ['web-phone']);
  assert.match(failures[0], /web-phone structure missing/);
  assert.deepEqual(copies, []);
});
