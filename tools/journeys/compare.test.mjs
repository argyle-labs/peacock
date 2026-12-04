import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import {
  CANVAS,
  DIFF_THRESHOLD,
  MASK,
  compareContent,
  compareStep,
  contentOf,
  describe,
  diffImages,
  exceeds,
  missingContent,
  normalise,
  pairsOf,
  verdictOf,
} from './compare.mjs';
import { requiredPlatforms } from './registry.mjs';

const solid = (width, height, [r, g, b]) => {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([r, g, b, 255], i * 4);
  return { width, height, data };
};

const paint = (image, x0, y0, x1, y1, [r, g, b]) => {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) image.data.set([r, g, b, 255], (y * image.width + x) * 4);
  }
  return image;
};

const SCALE = 2;
const phone = color => solid(CANVAS.width * SCALE, CANVAS.height * SCALE, color);

it('pairs every platform with every other once', () => {
  assert.deepEqual(pairsOf(['web-phone', 'ios', 'android']), [
    ['web-phone', 'ios'],
    ['web-phone', 'android'],
    ['ios', 'android'],
  ]);
});

it('requires only the paths the coverage manifest marks spec', () => {
  const entry = { web: { state: 'spec' }, ios: { state: 'pending' }, android: { state: 'spec' } };
  assert.deepEqual(requiredPlatforms(entry), ['web-phone', 'android']);
  assert.deepEqual(requiredPlatforms(undefined), []);
});

it('scales every capture to the canvas', () => {
  const image = normalise(phone([10, 20, 30]));
  assert.equal(image.width, CANVAS.width);
  assert.equal(image.height, CANVAS.height);
});

it('ignores differences inside the status bar and home indicator masks', () => {
  const bar = phone([200, 200, 200]);
  paint(bar, 0, 0, bar.width, MASK.top * SCALE, [0, 0, 0]);
  paint(bar, 0, bar.height - MASK.bottom * SCALE, bar.width, bar.height, [0, 0, 0]);
  assert.equal(diffImages(normalise(phone([200, 200, 200])), normalise(bar)).ratio, 0);
});

it('counts differences below the masks', () => {
  const changed = paint(phone([200, 200, 200]), 0, 400, CANVAS.width * SCALE, 800, [0, 0, 0]);
  const { ratio } = diffImages(normalise(phone([200, 200, 200])), normalise(changed));
  assert.ok(ratio > DIFF_THRESHOLD);
  assert.ok(exceeds(ratio));
});

const el = (role, text, y = 0) => ({ role, text, x: 0, y, width: 10, height: 10 });
const signIn = [
  el('heading', 'Sign in to orca'),
  el('textbox', 'Username'),
  el('button', 'Sign in'),
];

it('compares content across platforms, not layout', () => {
  const moved = signIn.map((element, index) => ({ ...element, y: 300 + index, width: 99 }));
  assert.deepEqual(compareContent(contentOf(signIn), contentOf(moved)), []);
});

it('names text that is missing, extra or out of order on one platform', () => {
  const web = contentOf(signIn);
  assert.deepEqual(compareContent(web, contentOf(signIn.slice(0, 2))), [
    'action "sign in" missing',
  ]);
  assert.deepEqual(compareContent(contentOf(signIn.slice(0, 2)), web), ['action "sign in" extra']);
  assert.deepEqual(compareContent(web, contentOf([signIn[1], signIn[0], signIn[2]])), [
    'order differs at 1: text "sign in to orca" vs action "username"',
  ]);
});

it('counts a repeated item on either side', () => {
  const web = contentOf(signIn);
  const twice = contentOf([...signIn, signIn[2]]);
  assert.deepEqual(compareContent(web, twice), ['action "sign in" extra']);
  assert.deepEqual(compareContent(twice, web), ['action "sign in" missing']);
});

it('matches text case-insensitively and through the story aliases', () => {
  const ios = [
    el('heading', 'SIGN IN TO ORCA'),
    el('textbox', 'User name'),
    el('button', 'Log in'),
  ];
  const aliases = { 'User name': 'Username', 'Log in': 'Sign in' };
  assert.deepEqual(compareContent(contentOf(signIn, aliases), contentOf(ios, aliases)), []);
});

it("drops each platform's own chrome", () => {
  const ios = [el('heading', 'Accounts'), ...signIn];
  assert.deepEqual(compareContent(contentOf(signIn), contentOf(ios, {}, ['Accounts'])), []);
});

it('lists required content a platform does not show', () => {
  assert.deepEqual(missingContent(signIn, ['username', 'Password', 'Sign in']), ['Password']);
});

const step = (overrides = {}) =>
  compareStep({
    images: { 'web-phone': phone([1, 2, 3]), ios: phone([1, 2, 3]) },
    structures: { 'web-phone': signIn, ios: signIn },
    required: ['web-phone', 'ios'],
    content: { must: ['Username', 'Sign in'] },
    ...overrides,
  });

it('passes platforms that look different but show the same content', () => {
  const result = step({ images: { 'web-phone': phone([255, 255, 255]), ios: phone([0, 0, 0]) } });
  assert.equal(verdictOf(result), 'PASS');
  assert.match(describe(result), /web-phone no baseline, ios no baseline/);
});

it('fails a step when a required platform lacks required content', () => {
  const result = step({ structures: { 'web-phone': signIn, ios: signIn.slice(0, 2) } });
  assert.equal(result.failed, true);
  assert.deepEqual(result.lacking, ['ios lacks "Sign in"']);
});

it('requires structure JSON from every required platform', () => {
  const result = step({ structures: { 'web-phone': signIn } });
  assert.deepEqual(result.missing, ['ios structure']);
  assert.equal(result.failed, true);
});

it('fails a step when a required platform has no capture', () => {
  const result = step({ images: { 'web-phone': phone([1, 2, 3]) } });
  assert.deepEqual(result.missing, ['ios']);
  assert.equal(result.failed, true);
});

it('compares each platform against its own baseline', () => {
  const grey = phone([200, 200, 200]);
  const same = step({ images: { 'web-phone': grey, ios: grey }, baselines: { ios: grey } });
  assert.equal(same.failed, false);
  assert.deepEqual(same.unbaselined, ['web-phone']);
  const changed = paint(phone([200, 200, 200]), 0, 400, CANVAS.width * SCALE, 800, [0, 0, 0]);
  const regressed = step({ images: { 'web-phone': grey, ios: changed }, baselines: { ios: grey } });
  assert.equal(regressed.failed, true);
  assert.match(describe(regressed), /ios vs baseline \d+\.\d+%/);
});

it('reports a single-platform step as content not compared', () => {
  const result = compareStep({
    images: { 'web-phone': phone([1, 2, 3]) },
    structures: { 'web-phone': signIn },
    required: ['web-phone'],
    content: { must: ['Sign in'] },
  });
  assert.equal(verdictOf(result), 'SINGLE');
  assert.equal(describe(result), 'single platform, content not compared, web-phone no baseline');
});

it('fails a step with no required content or a required structure with no items', () => {
  assert.deepEqual(step({ content: { must: [] } }).missing, [
    'required content (no must in journeys/steps.json)',
  ]);
  assert.deepEqual(step({ structures: { 'web-phone': signIn, ios: [] } }).missing, ['ios content']);
});

it('drops a role-scoped chrome entry only for that role', () => {
  const web = [el('link', 'orca'), el('heading', 'orca')];
  assert.deepEqual(contentOf(web, {}, [{ role: 'link', text: 'orca' }]), ['text "orca"']);
});
