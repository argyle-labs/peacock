import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, it } from 'node:test';
import { approvalPlan } from './approve.mjs';
import { CANVAS, WEB_VIEWPORTS } from './compare.mjs';
import { encodePng } from './png.mjs';
import { baselineName, captureName, webVariants } from './registry.mjs';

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
  capture(web, 'web.light.phone');
  capture(ios, 'ios', { shade: 0 });
  const { failures, copies } = plan([web, ios], ['web.light.phone', 'ios']);
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => [copy.from, copy.to]),
    [
      [join(web, 'web', story, 'empty.light.phone.png'), `/d/docs/journeys/${story}/implementation/empty.light.phone.png`],
      [join(ios, 'ios', story, 'empty.png'), `/d/docs/screenshots/ios/${story}/empty.png`],
      [join(web, 'web', story, 'empty.light.phone.json'), `/d/docs/journeys/${story}/implementation/empty.light.phone.json`],
      [join(ios, 'ios', story, 'empty.json'), `/d/docs/screenshots/ios/${story}/empty.json`],
    ],
  );
});

it('refuses a step whose content differs across platforms', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.phone');
  capture(root, 'ios', { structure: [...signIn, { ...signIn[1], text: 'Forgot password' }] });
  const { failures, copies } = plan([root], ['web.light.phone', 'ios']);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /web\.light\.phone vs ios: "forgot password" extra/);
  assert.deepEqual(copies, []);
});

it('refuses a step that lacks required content', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.phone', { structure: signIn.slice(0, 1) });
  const { failures } = plan([root], ['web.light.phone']);
  assert.match(failures[0], /web\.light\.phone lacks "Sign in"/);
});

it('refuses a step that drifts from its own approved baseline', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.phone', { shade: 255 });
  capture(approved, 'web.light.phone', { shade: 0, baseline: true });
  const { failures, copies } = plan([root], ['web.light.phone'], approved);
  assert.match(failures[0], /web\.light\.phone vs baseline 100\.00%/);
  assert.deepEqual(copies, []);
});

it('refuses a native step with no structure JSON', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.phone');
  capture(root, 'android', { structure: false });
  const { failures } = plan([root], ['web.light.phone', 'android']);
  assert.match(failures[0], /android structure missing/);
});

it('refuses a web step with no structure JSON', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.phone', { structure: false });
  const { failures, copies } = plan([root], ['web.light.phone']);
  assert.match(failures[0], /web\.light\.phone structure missing/);
  assert.deepEqual(copies, []);
});

it('fails a step whose baseline was deleted while a sibling step has one', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.phone');
  capture(approved, 'web.light.phone', { step: 'other', baseline: true });
  const steps = ['empty', 'other'];
  capture(root, 'web.light.phone', { step: 'other' });
  const strict = plan([root], ['web.light.phone'], approved, { steps });
  assert.match(strict.failures[0], /empty: .*web\.light\.phone baseline missing/);
  const accepted = plan([root], ['web.light.phone'], approved, { steps, allowNew: true });
  assert.deepEqual(accepted.failures, []);
});

it('fails an unbaselined step of a done story unless approved with --new', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  capture(root, 'web.light.phone');
  assert.match(
    plan([root], ['web.light.phone'], approved, { done: true }).failures[0],
    /baseline missing/,
  );
  assert.deepEqual(plan([root], ['web.light.phone'], approved).failures, []);
});

it('refuses a step with no required content or an empty structure', () => {
  const root = tmp('cap-');
  capture(root, 'web.light.phone');
  capture(root, 'ios', { structure: [] });
  const empty = plan([root], ['web.light.phone', 'ios']);
  assert.match(empty.failures[0], /ios content missing/);
  const unanchored = plan([root], ['web.light.phone'], '/d', { content: () => ({ must: [] }) });
  assert.match(
    unanchored.failures[0],
    /required content \(no must in journeys\/steps.json\) missing/,
  );
});

const variants = webVariants();
const sizeOf = key => (key.endsWith('.phone') ? undefined : WEB_VIEWPORTS[key.split('.')[2]]);
const captureWeb = (root, options = {}) => {
  for (const key of variants)
    capture(root, key, {
      ...options,
      size: sizeOf(key),
      structure: key === 'web.light.phone' ? signIn : false,
    });
};

it('approves every web variant and the content variant structure', () => {
  const root = tmp('cap-');
  captureWeb(root);
  const { failures, copies } = plan([root], ['web.light.phone'], '/d', { requiredImages: variants });
  assert.deepEqual(failures, []);
  assert.deepEqual(
    copies.map(copy => copy.to),
    [
      ...variants.map(key => `/d/docs/journeys/${story}/implementation/empty.${key.slice('web.'.length)}.png`),
      `/d/docs/journeys/${story}/implementation/empty.light.phone.json`,
    ],
  );
});

it('refuses a step missing any required web variant', () => {
  const root = tmp('cap-');
  captureWeb(root);
  rmSync(captureName(root, 'web.dark.desktop', story, 'empty'));
  const { failures, copies } = plan([root], ['web.light.phone'], '/d', { requiredImages: variants });
  assert.match(failures[0], /web\.dark\.desktop missing/);
  assert.deepEqual(copies, []);
});

it('compares a desktop variant against its own baseline at its own size', () => {
  const root = tmp('cap-');
  const approved = tmp('approved-');
  captureWeb(root);
  captureWeb(approved, { baseline: true });
  assert.deepEqual(plan([root], ['web.light.phone'], approved, { requiredImages: variants }).failures, []);
  capture(approved, 'web.dark.desktop', { shade: 0, size: sizeOf('web.dark.desktop'), structure: false, baseline: true });
  const { failures } = plan([root], ['web.light.phone'], approved, { requiredImages: variants });
  assert.match(failures[0], /web\.dark\.desktop vs baseline 100\.00%/);
});

for (const [key, message] of [
  ['web.light.foldable', /web\.light\.foldable is 690×841, not 690×840/],
  ['web.dark.tablet', /web\.dark\.tablet is 820×1181, not 820×1180/],
  ['web.light.desktop', /web\.light\.desktop is 1280×801, not 1280×800/],
])
  it(`refuses ${key} at the wrong size, even with no baseline yet`, () => {
    const root = tmp('cap-');
    captureWeb(root);
    const { width, height } = sizeOf(key);
    capture(root, key, { size: { width, height: height + 1 }, structure: false });
    for (const allowNew of [false, true]) {
      const { failures, copies } = plan([root], ['web.light.phone'], '/d', { requiredImages: variants, allowNew });
      assert.match(failures[0], message);
      assert.deepEqual(copies, []);
    }
  });
