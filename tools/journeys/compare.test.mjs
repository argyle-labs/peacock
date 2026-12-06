import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import {
  CANVAS,
  DIFF_THRESHOLD,
  MASK,
  chromeKey,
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
import { baselineName, captureName, requiredImageKeys, requiredPlatforms } from './registry.mjs';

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
  assert.deepEqual(pairsOf(['web.light.phone', 'ios', 'android']), [
    ['web.light.phone', 'ios'],
    ['web.light.phone', 'android'],
    ['ios', 'android'],
  ]);
});

it('requires only the paths the coverage manifest marks spec', () => {
  const entry = { web: { state: 'spec' }, ios: { state: 'pending' }, android: { state: 'spec' } };
  assert.deepEqual(requiredPlatforms(entry), ['web.light.phone', 'android']);
  const web = ['light', 'dark'].flatMap(theme => ['desktop', 'tablet', 'foldable', 'phone'].map(viewport => `web.${theme}.${viewport}`));
  assert.deepEqual(requiredImageKeys(entry), [...web, 'android']);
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
    '"sign in" missing',
  ]);
  assert.deepEqual(compareContent(contentOf(signIn.slice(0, 2)), web), ['"sign in" extra']);
  assert.deepEqual(compareContent(web, contentOf([signIn[1], signIn[0], signIn[2]])), [
    'order differs at 1: "sign in to orca" vs "username"',
  ]);
});

it('counts a repeated item on either side', () => {
  const web = contentOf(signIn);
  const twice = contentOf([...signIn, signIn[2]]);
  assert.deepEqual(compareContent(web, twice), ['"sign in" extra']);
  assert.deepEqual(compareContent(twice, web), ['"sign in" missing']);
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
    images: { 'web.light.phone': phone([1, 2, 3]), ios: phone([1, 2, 3]) },
    structures: { 'web.light.phone': signIn, ios: signIn },
    required: ['web.light.phone', 'ios'],
    content: { must: ['Username', 'Sign in'] },
    ...overrides,
  });

it('passes platforms that look different but show the same content', () => {
  const result = step({ images: { 'web.light.phone': phone([255, 255, 255]), ios: phone([0, 0, 0]) } });
  assert.equal(verdictOf(result), 'PASS');
  assert.match(describe(result), /web\.light\.phone no baseline, ios no baseline/);
});

it('fails a step when a required platform lacks required content', () => {
  const result = step({ structures: { 'web.light.phone': signIn, ios: signIn.slice(0, 2) } });
  assert.equal(result.failed, true);
  assert.deepEqual(result.lacking, ['ios lacks "Sign in"']);
});

it('requires structure JSON from every required platform', () => {
  const result = step({ structures: { 'web.light.phone': signIn } });
  assert.deepEqual(result.missing, ['ios structure']);
  assert.equal(result.failed, true);
});

it('fails a step when a required platform has no capture', () => {
  const result = step({ images: { 'web.light.phone': phone([1, 2, 3]) } });
  assert.deepEqual(result.missing, ['ios']);
  assert.equal(result.failed, true);
});

it('compares each platform against its own baseline', () => {
  const grey = phone([200, 200, 200]);
  const same = step({ images: { 'web.light.phone': grey, ios: grey }, baselines: { ios: grey } });
  assert.equal(same.failed, false);
  assert.deepEqual(same.unbaselined, ['web.light.phone']);
  const changed = paint(phone([200, 200, 200]), 0, 400, CANVAS.width * SCALE, 800, [0, 0, 0]);
  const regressed = step({ images: { 'web.light.phone': grey, ios: changed }, baselines: { ios: grey } });
  assert.equal(regressed.failed, true);
  assert.match(describe(regressed), /ios vs baseline \d+\.\d+%/);
});

it('reports a single-platform step as content not compared', () => {
  const result = compareStep({
    images: { 'web.light.phone': phone([1, 2, 3]) },
    structures: { 'web.light.phone': signIn },
    required: ['web.light.phone'],
    content: { must: ['Sign in'] },
  });
  assert.equal(verdictOf(result), 'SINGLE');
  assert.equal(describe(result), 'single platform, content not compared, web.light.phone no baseline');
});

it('fails a step with no required content or a required structure with no items', () => {
  assert.deepEqual(step({ content: { must: [] } }).missing, [
    'required content (no must in journeys/steps.json)',
  ]);
  assert.deepEqual(step({ structures: { 'web.light.phone': signIn, ios: [] } }).missing, ['ios content']);
});

it('drops a role-scoped chrome entry only for that role', () => {
  const web = [el('link', 'orca'), el('heading', 'orca')];
  assert.deepEqual(contentOf(web, {}, [{ role: 'link', text: 'orca' }]), ['"orca"']);
});

it('keeps a desktop capture at its own size and masks none of it', () => {
  const base = solid(1280, 800, [10, 10, 10]);
  const kept = normalise(base, 'web.dark.desktop');
  assert.deepEqual([kept.width, kept.height], [1280, 800]);
  const changed = normalise(base, 'web.dark.desktop');
  paint(changed, 0, 0, 1280, 40, [250, 250, 250]);
  assert.equal(diffImages(kept, changed).ratio, 40 / 800);
});

it('fits a web phone capture of any theme to the canvas without an inset', () => {
  const image = normalise(solid(390, 763, [1, 2, 3]), 'web.dark.phone');
  assert.deepEqual([image.width, image.height], [CANVAS.width, CANVAS.height]);
});

it('keys chrome by web viewport or by platform', () => {
  assert.equal(chromeKey('web.dark.desktop'), 'web.desktop');
  assert.equal(chromeKey('web.light.phone'), 'web.phone');
  assert.equal(chromeKey('web.dark.foldable'), 'web.foldable');
  assert.equal(chromeKey('ios'), 'ios');
});

it('fails images of different sizes outright', () => {
  assert.equal(diffImages(solid(2, 2, [0, 0, 0]), solid(3, 2, [0, 0, 0])).ratio, 1);
});

it('drops web chrome keyed by viewport from the web content variant', () => {
  const web = [el('link', 'orca'), ...signIn];
  const content = { must: ['Username', 'Sign in'], chrome: { 'web.phone': [{ role: 'link', text: 'orca' }] } };
  assert.equal(step({ structures: { 'web.light.phone': web, ios: signIn }, content }).structural[0].mismatches.length, 0);
  assert.notEqual(step({ structures: { 'web.light.phone': web, ios: signIn } }).structural[0].mismatches.length, 0);
});

it('names capture and baseline files only from plain story, step and variant names', () => {
  assert.equal(captureName('/c', 'web.dark.desktop', 'a/b', 'c'), '/c/web/a/b/c.dark.desktop.png');
  assert.equal(baselineName('/r', 'ios', 'a/b', 'c', 'json'), '/r/docs/screenshots/ios/a/b/c.json');
  for (const [key, story, step] of [
    ['web.dark.desktop', '../a/b', 'c'],
    ['web.dark.desktop', 'a/b/c', 'd'],
    ['web.dark.desktop', 'a/b', '../c'],
    ['web.dark', 'a/b', 'c'],
    ['../ios', 'a/b', 'c'],
    ['web.dark.desk/top', 'a/b', 'c'],
  ]) {
    assert.throws(() => captureName('/c', key, story, step), /unsafe capture name/);
    assert.throws(() => baselineName('/r', key, story, step), /unsafe capture name/);
  }
});
