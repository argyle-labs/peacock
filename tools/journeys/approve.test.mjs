import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, it } from 'node:test';
import { approvalPlan } from './approve.mjs';
import { CANVAS } from './compare.mjs';
import { encodePng } from './png.mjs';
import { baselineName, captureName } from './registry.mjs';

const cleanup = [];
after(() => {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});
const tmp = prefix => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  cleanup.push(dir);
  return dir;
};

const story = 'accounts/sign-in';
const screen = (shade, { width = CANVAS.width, height = CANVAS.height } = {}) =>
  encodePng({ width, height, data: Buffer.alloc(width * height * 4, shade) });

const signIn = [
  { role: 'textbox', text: 'Username', x: 0, y: 0, width: 1, height: 1 },
  { role: 'button', text: 'Sign in', x: 0, y: 0, width: 1, height: 1 },
];

function capture(root, platform, { shade = 200, structure = signIn, step = 'empty', baseline = false, size } = {}) {
  const name = (baseline ? baselineName : captureName)(root, platform, story, step, 'png');
  mkdirSync(dirname(name), { recursive: true });
  writeFileSync(name, screen(shade, size));
  if (structure) writeFileSync(name.replace(/\.png$/, '.json'), JSON.stringify(structure));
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
  const web = tmp('web-');
  const ios = tmp('ios-');
  capture(web, 'web.light.mobile');
  capture(ios, 'ios', { shade: 0 });
  const { failures, copies } = plan([web, ios], ['web.light.mobile', 'ios']);
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => [copy.from, copy.to]),
    [
      [join(web, 'web', story, 'empty.light.mobile.png'), `/d/docs/journeys/${story}/implementation/empty.light.mobile.png`],
      [join(ios, 'ios', story, 'empty.png'), `/d/docs/screenshots/ios/${story}/empty.png`],
      [join(web, 'web', story, 'empty.light.mobile.json'), `/d/docs/journeys/${story}/implementation/empty.light.mobile.json`],
      [join(ios, 'ios', story, 'empty.json'), `/d/docs/screenshots/ios/${story}/empty.json`],
    ],
  );
});

it('refuses a step whose content differs across platforms', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.mobile');
  capture(root, 'ios', { structure: [...signIn, { ...signIn[1], text: 'Forgot password' }] });
  const { failures, copies } = plan([root], ['web.light.mobile', 'ios']);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /web\.light\.mobile vs ios: "forgot password" extra/);
  assert.deepEqual(copies, []);
});

it('refuses a step that lacks required content', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.mobile', { structure: signIn.slice(0, 1) });
  const { failures } = plan([root], ['web.light.mobile']);
  assert.match(failures[0], /web\.light\.mobile lacks "Sign in"/);
});

it('refuses a step that drifts from its own approved baseline', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.mobile', { shade: 255 });
  capture(approved, 'web.light.mobile', { shade: 0, baseline: true });
  const { failures, copies } = plan([root], ['web.light.mobile'], approved);
  assert.match(failures[0], /web\.light\.mobile vs baseline 100\.00%/);
  assert.deepEqual(copies, []);
});

it('refuses a native step with no structure JSON', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.mobile');
  capture(root, 'android', { structure: false });
  const { failures } = plan([root], ['web.light.mobile', 'android']);
  assert.match(failures[0], /android structure missing/);
});

it('refuses a web step with no structure JSON', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.mobile', { structure: false });
  const { failures, copies } = plan([root], ['web.light.mobile']);
  assert.match(failures[0], /web\.light\.mobile structure missing/);
  assert.deepEqual(copies, []);
});

it('fails a step whose baseline was deleted while a sibling step has one', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.mobile');
  capture(approved, 'web.light.mobile', { step: 'other', baseline: true });
  const steps = ['empty', 'other'];
  capture(root, 'web.light.mobile', { step: 'other' });
  const strict = plan([root], ['web.light.mobile'], approved, { steps });
  assert.match(strict.failures[0], /empty: .*web\.light\.mobile baseline missing/);
  const accepted = plan([root], ['web.light.mobile'], approved, { steps, allowNew: true });
  assert.deepEqual(accepted.failures, []);
});

it('fails an unbaselined step of a done story unless approved with --new', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.mobile');
  assert.match(
    plan([root], ['web.light.mobile'], approved, { done: true }).failures[0],
    /baseline missing/,
  );
  assert.deepEqual(plan([root], ['web.light.mobile'], approved).failures, []);
});

it('refuses a step with no required content or an empty structure', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.mobile');
  capture(root, 'ios', { structure: [] });
  const empty = plan([root], ['web.light.mobile', 'ios']);
  assert.match(empty.failures[0], /ios content missing/);
  const unanchored = plan([root], ['web.light.mobile'], '/d', { content: () => ({ must: [] }) });
  assert.match(
    unanchored.failures[0],
    /required content \(no must in journeys\/steps.json\) missing/,
  );
});

const webVariants = ['web.light.desktop', 'web.light.mobile', 'web.dark.desktop', 'web.dark.mobile'];
const desktop = { width: 1280, height: 800 };
const captureWeb = (root, options = {}) => {
  for (const key of webVariants)
    capture(root, key, {
      ...options,
      size: key.endsWith('.desktop') ? desktop : undefined,
      structure: key === 'web.light.mobile' ? signIn : false,
    });
};

it('approves every web variant and the content variant structure', () => {
  const root = tmp('cap-');
  captureWeb(root);
  const { failures, copies } = plan([root], ['web.light.mobile'], '/d', { requiredImages: webVariants });
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => copy.to),
    [
      ...['light.desktop', 'light.mobile', 'dark.desktop', 'dark.mobile'].map(
        variant => `/d/docs/journeys/${story}/implementation/empty.${variant}.png`,
      ),
      `/d/docs/journeys/${story}/implementation/empty.light.mobile.json`,
    ],
  );
});

it('refuses a step missing any required web variant', () => {
  const root = tmp('cap-');
  captureWeb(root);
  rmSync(captureName(root, 'web.dark.desktop', story, 'empty'));
  const { failures, copies } = plan([root], ['web.light.mobile'], '/d', { requiredImages: webVariants });
  assert.match(failures[0], /web\.dark\.desktop missing/);
  assert.deepEqual(copies, []);
});

it('compares a desktop variant against its own baseline at its own size', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  captureWeb(root);
  captureWeb(approved, { baseline: true });
  assert.deepEqual(plan([root], ['web.light.mobile'], approved, { requiredImages: webVariants }).failures, []);
  capture(approved, 'web.dark.desktop', { shade: 0, size: desktop, structure: false, baseline: true });
  const { failures } = plan([root], ['web.light.mobile'], approved, { requiredImages: webVariants });
  assert.match(failures[0], /web\.dark\.desktop vs baseline 100\.00%/);
});

it('refuses a desktop variant at the wrong size, even with no baseline yet', () => {
  const root = tmp('cap-');
  captureWeb(root);
  capture(root, 'web.light.desktop', { size: { width: 1280, height: 801 }, structure: false });
  for (const allowNew of [false, true]) {
    const { failures, copies } = plan([root], ['web.light.mobile'], '/d', { requiredImages: webVariants, allowNew });
    assert.match(failures[0], /web\.light\.desktop is 1280×801, not 1280×800/);
    assert.deepEqual(copies, []);
  }
});
