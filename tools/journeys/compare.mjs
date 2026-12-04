import { resize } from './png.mjs';

export const CANVAS = { width: 390, height: 844 };
export const MASK = { top: 47, bottom: 34 };
export const INSETS = { 'web-phone': { top: 0, bottom: 0 }, android: { top: 24, bottom: 24 } };
export const WEB_PHONE_VIEWPORT = {
  width: CANVAS.width,
  height: CANVAS.height - MASK.top - MASK.bottom,
};
const PIXEL_TOLERANCE = 0.1;
export const DIFF_THRESHOLD = 0.03;

const maxDistance = Math.sqrt(3 * 255 * 255);

const isMasked = y => y < MASK.top || y >= CANVAS.height - MASK.bottom;

export function normalise(image, platform) {
  const inset = INSETS[platform] ?? MASK;
  const contentHeight = CANVAS.height - MASK.top - MASK.bottom;
  const scaled = resize(image, CANVAS.width, contentHeight + inset.top + inset.bottom);
  const out = {
    width: CANVAS.width,
    height: CANVAS.height,
    data: Buffer.alloc(CANVAS.width * CANVAS.height * 4),
  };
  scaled.data.copy(
    out.data,
    MASK.top * CANVAS.width * 4,
    inset.top * CANVAS.width * 4,
    (inset.top + contentHeight) * CANVAS.width * 4,
  );
  return out;
}

function blank(image, regions) {
  for (const { top, height, left = 0, width = CANVAS.width } of regions) {
    for (let y = top; y < top + height; y++) {
      image.data.fill(0, (y * CANVAS.width + left) * 4, (y * CANVAS.width + left + width) * 4);
    }
  }
}

const distanceAt = (a, b, at, bt) =>
  Math.hypot(
    a.data[at] - b.data[bt],
    a.data[at + 1] - b.data[bt + 1],
    a.data[at + 2] - b.data[bt + 2],
  ) / maxDistance;

const matchesNear = (a, b, x, y) => {
  const at = (y * a.width + x) * 4;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= b.width || ny >= b.height) continue;
      if (distanceAt(a, b, at, (ny * b.width + nx) * 4) <= PIXEL_TOLERANCE) return true;
    }
  }
  return false;
};

export function diffImages(a, b) {
  const data = Buffer.alloc(a.data.length);
  let differing = 0;
  let compared = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const at = (y * a.width + x) * 4;
      if (isMasked(y)) {
        data.set([128, 128, 128, 255], at);
        continue;
      }
      compared++;
      const differs =
        distanceAt(a, b, at, at) > PIXEL_TOLERANCE &&
        !(matchesNear(a, b, x, y) && matchesNear(b, a, x, y));
      if (differs) {
        differing++;
        data.set([255, 0, 80, 255], at);
      } else {
        data.set([a.data[at] >> 1, a.data[at + 1] >> 1, a.data[at + 2] >> 1, 255], at);
      }
    }
  }
  return { ratio: compared === 0 ? 0 : differing / compared, image: { ...a, data } };
}

const keyOf = element => `${element.role} "${element.text}"`;
const boundsOf = ({ x, y, width, height }) => `${x},${y} ${width}x${height}`;

export function compareStructure(a, b) {
  const unmatched = [...b];
  const mismatches = [];
  for (const element of a) {
    const index = unmatched.findIndex(other => keyOf(other) === keyOf(element));
    if (index < 0) {
      mismatches.push(`${keyOf(element)} missing`);
      continue;
    }
    const [other] = unmatched.splice(index, 1);
    if (boundsOf(element) !== boundsOf(other))
      mismatches.push(`${keyOf(element)} at ${boundsOf(element)} vs ${boundsOf(other)}`);
  }
  for (const element of unmatched) mismatches.push(`${keyOf(element)} extra`);
  return mismatches;
}

export const exceeds = ratio => ratio > DIFF_THRESHOLD;

export function pairsOf(names) {
  return names.flatMap((first, index) => names.slice(index + 1).map(second => [first, second]));
}

// Web writes its structure on every capture, so it is required there; native
// captures may omit it and are then compared pixel only.
export function compareStep(images, required, ignored = [], structures = {}) {
  const present = Object.keys(images).filter(name => images[name]);
  const missing = [
    ...required.filter(name => !images[name]),
    ...required
      .filter(name => name === 'web-phone' && !structures[name])
      .map(name => `${name} structure`),
  ];
  const pixelOnly = required.filter(
    name => name !== 'web-phone' && images[name] && !structures[name],
  );
  const structural = pairsOf(required.filter(name => structures[name])).map(([a, b]) => ({
    a,
    b,
    mismatches: compareStructure(structures[a], structures[b]),
  }));
  const normalised = Object.fromEntries(present.map(name => [name, normalise(images[name], name)]));
  for (const image of Object.values(normalised)) blank(image, ignored);
  const pairs = pairsOf(present).map(([a, b]) => {
    const { ratio, image } = diffImages(normalised[a], normalised[b]);
    return { a, b, ratio, failed: exceeds(ratio), diff: image };
  });
  return {
    missing,
    pixelOnly,
    single: present.length < 2,
    pairs,
    structural,
    normalised,
    failed:
      missing.length > 0 ||
      pairs.some(pair => pair.failed) ||
      structural.some(pair => pair.mismatches.length > 0),
  };
}

export function verdictOf(result) {
  if (result.failed) return 'FAIL';
  if (result.single) return 'SINGLE';
  return 'PASS';
}

export function describe(result) {
  return [
    ...result.missing.map(name => `${name} missing`),
    ...(result.single && !result.failed ? ['single platform, not compared'] : []),
    ...result.pixelOnly.map(name => `${name} pixel only`),
    ...result.pairs.map(pair => `${pair.a} vs ${pair.b} ${(pair.ratio * 100).toFixed(2)}%`),
    ...result.structural.flatMap(pair =>
      pair.mismatches.map(mismatch => `${pair.a} vs ${pair.b}: ${mismatch}`),
    ),
  ].join(', ');
}
