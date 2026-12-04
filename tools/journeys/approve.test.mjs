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

const signIn = [
  { role: 'textbox', text: 'Username', x: 0, y: 0, width: 1, height: 1 },
  { role: 'button', text: 'Sign in', x: 0, y: 0, width: 1, height: 1 },
];

function capture(root, platform, { shade = 200, structure = signIn, step = 'empty' } = {}) {
  const dir = join(root, platform, story);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${step}.png`), screen(shade));
  if (structure) writeFileSync(join(dir, `${step}.json`), JSON.stringify(structure));
}

const plan = (roots, required, destRoot = '/d', options = {}) =>
  approvalPlan({
    story,
    steps: ['empty'],
    content: () => ({ must: ['Username', 'Sign in'] }),
    required,
    roots,
    destRoot,
    ...options,
  });

it('copies each required platform from whichever captures root holds it', () => {
  const web = mkdtempSync(join(tmpdir(), 'web-'));
  const ios = mkdtempSync(join(tmpdir(), 'ios-'));
  capture(web, 'web-phone');
  capture(ios, 'ios', { shade: 0 });
  const { failures, copies } = plan([web, ios], ['web-phone', 'ios']);
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => [copy.from, copy.to]),
    [
      [join(web, 'web-phone', story, 'empty.png'), `/d/web-phone/${story}/empty.png`],
      [join(web, 'web-phone', story, 'empty.json'), `/d/web-phone/${story}/empty.json`],
      [join(ios, 'ios', story, 'empty.png'), `/d/ios/${story}/empty.png`],
      [join(ios, 'ios', story, 'empty.json'), `/d/ios/${story}/empty.json`],
    ],
  );
});

it('refuses a step whose content differs across platforms', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone');
  capture(root, 'ios', { structure: [...signIn, { ...signIn[1], text: 'Forgot password' }] });
  const { failures, copies } = plan([root], ['web-phone', 'ios']);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /web-phone vs ios: action "forgot password" extra/);
  assert.deepEqual(copies, []);
});

it('refuses a step that lacks required content', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone', { structure: signIn.slice(0, 1) });
  const { failures } = plan([root], ['web-phone']);
  assert.match(failures[0], /web-phone lacks "Sign in"/);
});

it('refuses a step that drifts from its own approved baseline', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  const approved = mkdtempSync(join(tmpdir(), 'approved-'));
  capture(root, 'web-phone', { shade: 255 });
  capture(approved, 'web-phone', { shade: 0 });
  const { failures, copies } = plan([root], ['web-phone'], approved);
  assert.match(failures[0], /web-phone vs baseline 100\.00%/);
  assert.deepEqual(copies, []);
});

it('refuses a native step with no structure JSON', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone');
  capture(root, 'android', { structure: false });
  const { failures } = plan([root], ['web-phone', 'android']);
  assert.match(failures[0], /android structure missing/);
});

it('refuses a web step with no structure JSON', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone', { structure: false });
  const { failures, copies } = plan([root], ['web-phone']);
  assert.match(failures[0], /web-phone structure missing/);
  assert.deepEqual(copies, []);
});

it('fails a step whose baseline was deleted while a sibling step has one', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  const approved = mkdtempSync(join(tmpdir(), 'approved-'));
  capture(root, 'web-phone');
  capture(approved, 'web-phone', { step: 'other' });
  const steps = ['empty', 'other'];
  capture(root, 'web-phone', { step: 'other' });
  const strict = plan([root], ['web-phone'], approved, { steps });
  assert.match(strict.failures[0], /empty: .*web-phone baseline missing/);
  const accepted = plan([root], ['web-phone'], approved, { steps, allowNew: true });
  assert.deepEqual(accepted.failures, []);
});

it('fails an unbaselined step of a done story unless approved with --new', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  const approved = mkdtempSync(join(tmpdir(), 'approved-'));
  capture(root, 'web-phone');
  assert.match(
    plan([root], ['web-phone'], approved, { done: true }).failures[0],
    /baseline missing/,
  );
  assert.deepEqual(plan([root], ['web-phone'], approved).failures, []);
});

it('refuses a step with no required content or an empty structure', () => {
  const root = mkdtempSync(join(tmpdir(), 'cap-'));
  capture(root, 'web-phone');
  capture(root, 'ios', { structure: [] });
  const empty = plan([root], ['web-phone', 'ios']);
  assert.match(empty.failures[0], /ios content missing/);
  const unanchored = plan([root], ['web-phone'], '/d', { content: () => ({ must: [] }) });
  assert.match(
    unanchored.failures[0],
    /required content \(no must in journeys\/steps.json\) missing/,
  );
});
