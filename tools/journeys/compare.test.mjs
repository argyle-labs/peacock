import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import {
  CANVAS,
  DIFF_THRESHOLD,
  MASK,
  compareStep,
  compareStructure,
  describe,
  diffImages,
  exceeds,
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

it('names an element that moved or is missing on one path', () => {
  const button = { role: 'button', text: 'Sign in', x: 0, y: 0, width: 10, height: 10 };
  assert.deepEqual(compareStructure([button], [{ ...button, y: 4 }]), [
    'button "Sign in" at 0,0 10x10 vs 0,4 10x10',
  ]);
  assert.deepEqual(compareStructure([button], []), ['button "Sign in" missing']);
});

it('fails a step when a required path has no capture', () => {
  const result = compareStep({ 'web-phone': phone([1, 2, 3]) }, ['web-phone', 'ios'], [], {
    'web-phone': [],
  });
  assert.deepEqual(result.missing, ['ios']);
  assert.equal(result.failed, true);
});

it('reports a single-platform step as not compared', () => {
  const result = compareStep({ 'web-phone': phone([1, 2, 3]) }, ['web-phone'], [], {
    'web-phone': [],
  });
  assert.equal(verdictOf(result), 'SINGLE');
  assert.equal(describe(result), 'single platform, not compared');
});

it('compares a native capture with no structure pixel only', () => {
  const images = { 'web-phone': phone([1, 2, 3]), ios: phone([1, 2, 3]) };
  const result = compareStep(images, ['web-phone', 'ios'], [], { 'web-phone': [] });
  assert.equal(result.failed, false);
  assert.deepEqual(result.pixelOnly, ['ios']);
  assert.match(describe(result), /ios pixel only/);
});
