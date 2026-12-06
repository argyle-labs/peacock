import { resize } from './png.mjs';

export const CANVAS = { width: 390, height: 844 };
export const MASK = { top: 47, bottom: 34 };
export const INSETS = { web: { top: 0, bottom: 0 }, android: { top: 24, bottom: 24 } };
// The web phone viewport is the shared canvas below the status bar and above
// the home indicator, so web phone captures line up with iOS and Android.
export const WEB_VIEWPORTS = {
  phone: { width: CANVAS.width, height: CANVAS.height - MASK.top - MASK.bottom },
  foldable: { width: 690, height: 840 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1280, height: 800 },
};
export const WEB_PHONE_VIEWPORT = WEB_VIEWPORTS.phone;
const PIXEL_TOLERANCE = 0.1;
export const DIFF_THRESHOLD = 0.03;

const maxDistance = Math.sqrt(3 * 255 * 255);

// Chrome is keyed by platform, or `web.<viewport>` for a web variant.
export const chromeKey = key => (key.startsWith('web.') ? `web.${key.split('.')[2]}` : key);

// Phone captures are fitted to the shared canvas, whose status bar and home
// indicator bands are masked. Every other web viewport has no canvas and is
// compared as captured.
const onCanvas = key => !key.startsWith('web.') || key.split('.')[2] === 'phone';
const isMasked = (image, y) =>
  image.width === CANVAS.width && image.height === CANVAS.height && (y < MASK.top || y >= CANVAS.height - MASK.bottom);

export function normalise(image, platform = '') {
  if (!onCanvas(platform)) return { ...image, data: Buffer.from(image.data) };
  const inset = INSETS[platform.startsWith('web.') ? 'web' : platform] ?? MASK;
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
  for (const { top, height, left = 0, width = image.width } of regions) {
    for (let y = top; y < Math.min(top + height, image.height); y++) {
      image.data.fill(0, (y * image.width + left) * 4, (y * image.width + left + width) * 4);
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
  if (a.width !== b.width || a.height !== b.height) return { ratio: 1, image: a };
  const data = Buffer.alloc(a.data.length);
  let differing = 0;
  let compared = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const at = (y * a.width + x) * 4;
      if (isMasked(a, y)) {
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

export const normaliseText = (text, aliases = {}) => {
  const lower = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const canonical = Object.entries(aliases).find(([variant]) => variant.toLowerCase() === lower);
  return canonical ? canonical[1].toLowerCase() : lower;
};

// The content a platform shows for a step: each text and action label in
// order, with layout and the platform's own chrome (nav bar titles and the
// like) dropped. Roles are not compared: Maestro's iOS hierarchy carries no
// element type, so an iOS button is indistinguishable from text. A chrome
// entry with a role drops only that role's element, so the header's "orca"
// link goes while a screen titled "orca" stays.
export function contentOf(structure, aliases = {}, chrome = []) {
  const ignored = chrome.map(entry => {
    const { text, role } = typeof entry === 'string' ? { text: entry } : entry;
    return { text: normaliseText(text, aliases), role };
  });
  const isChrome = (element, text) =>
    ignored.some(entry => entry.text === text && (!entry.role || entry.role === element.role));
  return structure.flatMap(element => {
    const text = normaliseText(element.text, aliases);
    if (!text || isChrome(element, text)) return [];
    return [`"${text}"`];
  });
}

const countsOf = items => {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
};

// Compared as multisets first, so a repeated item counts: two "Sign in"
// buttons against one is a mismatch in either direction.
export function compareContent(a, b) {
  const inA = countsOf(a);
  const inB = countsOf(b);
  const mismatches = [
    ...[...inA].flatMap(([item, count]) =>
      Array(Math.max(0, count - (inB.get(item) ?? 0))).fill(`${item} missing`),
    ),
    ...[...inB].flatMap(([item, count]) =>
      Array(Math.max(0, count - (inA.get(item) ?? 0))).fill(`${item} extra`),
    ),
  ];
  if (mismatches.length) return mismatches;
  const at = a.findIndex((item, index) => item !== b[index]);
  return at < 0 ? [] : [`order differs at ${at + 1}: ${a[at]} vs ${b[at]}`];
}

export function missingContent(structure, must = [], aliases = {}) {
  const texts = new Set(structure.map(element => normaliseText(element.text, aliases)));
  return must.filter(text => !texts.has(normaliseText(text, aliases)));
}

export const exceeds = ratio => ratio > DIFF_THRESHOLD;

export function pairsOf(names) {
  return names.flatMap((first, index) => names.slice(index + 1).map(second => [first, second]));
}

// Platforms are compared by content (required texts and actions, in order),
// never by pixels; each platform's pixels are compared only against its own
// approved baseline. A step with no baseline passes the pixel check only when
// its platform is not in `expectBaseline`.
export function compareStep({
  images,
  structures = {},
  baselines = {},
  expectBaseline = [],
  required,
  requiredImages = required,
  ignored = [],
  content = {},
}) {
  const { must = [], aliases = {}, chrome = {} } = content;
  const missing = [
    ...requiredImages.filter(name => !images[name]),
    ...required.filter(name => !structures[name]).map(name => `${name} structure`),
    ...required.filter(name => structures[name]?.length === 0).map(name => `${name} content`),
    ...(must.length ? [] : ['required content (no must in journeys/steps.json)']),
  ];
  const withStructure = required.filter(name => structures[name]);
  const lacking = withStructure.flatMap(name =>
    missingContent(structures[name], must, aliases).map(text => `${name} lacks "${text}"`),
  );
  const contents = Object.fromEntries(
    withStructure.map(name => [name, contentOf(structures[name], aliases, chrome[chromeKey(name)])]),
  );
  const structural = pairsOf(withStructure).map(([a, b]) => ({
    a,
    b,
    mismatches: compareContent(contents[a], contents[b]),
  }));
  const present = Object.keys(images).filter(name => images[name]);
  // A capture compared as captured is never fitted to a canvas, so its size is
  // checked even before it has a baseline.
  const wrongSize = present.filter(name => !onCanvas(name)).flatMap(name => {
    const { width, height } = images[name];
    const expected = WEB_VIEWPORTS[name.split('.')[2]];
    if (!expected) return [`${name} has no known viewport size`];
    if (width === expected.width && height === expected.height) return [];
    return [`${name} is ${width}×${height}, not ${expected.width}×${expected.height}`];
  });
  const normalised = Object.fromEntries(present.map(name => [name, normalise(images[name], name)]));
  for (const [name, image] of Object.entries(normalised)) if (onCanvas(name)) blank(image, ignored);
  const unbaselined = present.filter(name => !baselines[name]);
  const baselineMissing = unbaselined.filter(name => expectBaseline.includes(name));
  const regressions = present
    .filter(name => baselines[name])
    .map(name => {
      const baseline = normalise(baselines[name], name);
      if (onCanvas(name)) blank(baseline, ignored);
      const { ratio, image } = diffImages(baseline, normalised[name]);
      return { platform: name, ratio, failed: exceeds(ratio), diff: image };
    });
  return {
    missing,
    lacking,
    wrongSize,
    unbaselined,
    baselineMissing,
    single: present.length < 2,
    regressions,
    structural,
    normalised,
    failed:
      missing.length > 0 ||
      lacking.length > 0 ||
      wrongSize.length > 0 ||
      baselineMissing.length > 0 ||
      regressions.some(regression => regression.failed) ||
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
    ...result.lacking,
    ...(result.wrongSize ?? []),
    ...(result.single && !result.failed ? ['single platform, content not compared'] : []),
    ...result.unbaselined.map(name =>
      result.baselineMissing.includes(name)
        ? `${name} baseline missing (approve --new to accept)`
        : `${name} no baseline`,
    ),
    ...result.regressions.map(
      regression => `${regression.platform} vs baseline ${(regression.ratio * 100).toFixed(2)}%`,
    ),
    ...result.structural.flatMap(pair =>
      pair.mismatches.map(mismatch => `${pair.a} vs ${pair.b}: ${mismatch}`),
    ),
  ].join(', ');
}
