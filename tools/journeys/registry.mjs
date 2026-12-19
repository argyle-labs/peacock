import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export { chromeKey } from './compare.mjs';

export const repoRoot = join(import.meta.dirname, '..', '..');

const readJson = file => JSON.parse(readFileSync(join(repoRoot, file), 'utf8'));

export const loadSteps = () => readJson('journeys/steps.json');
export const loadCoverage = () => readJson('journeys/coverage.json');
export const loadChrome = () => readJson('journeys/chrome.json');
export const loadWebManifest = () => readJson('docs/journeys/platform.json');

export const nativePlatforms = ['ios', 'android'];

// Web captures one image per theme × viewport, keyed `web.<theme>.<viewport>`;
// each native platform captures one image, keyed by its name.
export const webVariants = (manifest = loadWebManifest()) =>
  manifest.themes.flatMap(theme => manifest.viewports.map(viewport => `web.${theme}.${viewport}`));
export const webContentVariant = (manifest = loadWebManifest()) =>
  `web.${manifest.contentTheme ?? 'light'}.${manifest.primaryViewport}`;

// The image keys whose content is compared across platforms: web's content
// variant and each native platform.
export const contentPlatforms = (manifest = loadWebManifest()) => [webContentVariant(manifest), ...nativePlatforms];
export const imageKeys = (manifest = loadWebManifest()) => [...webVariants(manifest), ...nativePlatforms];

export const coverageKey = key => (key.startsWith('web.') ? 'web' : key);

/**
 * @param {unknown} global
 * @param {unknown} entry
 */
function withOwnChrome(global, entry) {
  const chrome = /** @type {Record<string, unknown[]>} */ (global);
  const own = /** @type {{ chrome?: Record<string, unknown[]> } | undefined} */ (entry)?.chrome ?? {};
  const keys = [...new Set([...Object.keys(chrome), ...Object.keys(own)])];
  return Object.fromEntries(keys.map(key => [key, [...(chrome[key] ?? []), ...(own[key] ?? [])]]));
}

export function stepContent(entry, step, chrome) {
  return { must: entry?.content?.[step]?.must ?? [], aliases: entry?.aliases ?? {}, chrome: withOwnChrome(chrome, entry) };
}

/** @param {unknown} state */
const isBuilt = state => state === 'spec' || state === 'done';
const built = (entry, key) => isBuilt(entry?.[coverageKey(key)]?.state);

export const requiredPlatforms = (entry, manifest) => contentPlatforms(manifest).filter(key => built(entry, key));
/** @param {Record<string, { state?: string, exception?: string } | undefined> | undefined} entry */
export const notCompared = entry =>
  nativePlatforms
    .filter(key => !built(entry, key))
    .map(key => {
      const path = entry?.[key];
      const tracked = path?.exception ? ` (${path.exception})` : '';
      return `${key} is ${path?.state ?? 'missing'}, not compared${tracked}`;
    });
/**
 * @param {unknown} coverage
 * @param {unknown} story
 */
export function logNotCompared(coverage, story) {
  const entries = /** @type {Record<string, Parameters<typeof notCompared>[0]>} */ (coverage);
  for (const note of notCompared(entries[String(story)])) console.log(`NOTE ${String(story)}: ${note}`);
}
export const requiredImageKeys = (entry, manifest) => imageKeys(manifest).filter(key => built(entry, key));

// Story ids, steps and image keys become path segments, so each must be a
// plain name: nothing here can point outside the capture or baseline root.
const segment = /^[a-z0-9-]+$/;
function checkedNames(key, story, step) {
  const [cat, slug, ...rest] = story.split('/');
  const keyParts = key.split('.');
  const ok =
    rest.length === 0 &&
    [cat, slug, step].every(part => segment.test(part ?? '')) &&
    (key.startsWith('web.') ? keyParts.length === 3 : keyParts.length === 1) &&
    keyParts.every(part => segment.test(part));
  if (!ok) throw new Error(`unsafe capture name: ${key} ${story} ${step}`);
}

// Captures: `<root>/web/<story>/<step>.<theme>.<viewport>.<ext>` and
// `<root>/<platform>/<story>/<step>.<ext>`.
export function captureName(root, key, story, step, extension = 'png') {
  checkedNames(key, story, step);
  if (!key.startsWith('web.')) return join(root, key, story, `${step}.${extension}`);
  return join(root, 'web', story, `${step}.${key.slice('web.'.length)}.${extension}`);
}

// Approved baselines: web's under `docs/journeys/<story>/implementation/`,
// each native platform's under `docs/screenshots/<platform>/<story>/`.
export function baselineName(root, key, story, step, extension = 'png') {
  checkedNames(key, story, step);
  if (!key.startsWith('web.')) return join(root, 'docs', 'screenshots', key, story, `${step}.${extension}`);
  return join(root, 'docs', 'journeys', story, 'implementation', `${step}.${key.slice('web.'.length)}.${extension}`);
}

// The approved image that stands for a platform's step in the story docs: web's
// content variant, or the native platform's single capture. Repo-relative.
export const approvedShot = (platform, story, step, manifest = loadWebManifest()) =>
  baselineName('', platform === 'web' ? webContentVariant(manifest) : platform, story, step);
