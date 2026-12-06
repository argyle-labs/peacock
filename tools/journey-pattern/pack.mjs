import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const inputFiles = [
  'docs/stories',
  'docs/wireframes',
  'journeys/steps.json',
  'journeys/chrome.json',
  'journeys/coverage.json',
  'journeys/gates.json',
  'journeys/retired.json',
];

// coverage.json is retired once every platform publishes status.json.
export const optionalFiles = ['journeys/coverage.json'];

export const patternFiles = [
  'tools/journey-pattern',
  'tools/journeys/compare.mjs',
  'tools/journeys/png.mjs',
];

// Stages the two release bundles as directories under `out`: the shared
// inputs and the versioned pattern package, each at its repo-relative path.
export function pack(root, out) {
  const bundles = { 'journey-inputs': inputFiles, 'journey-pattern': patternFiles };
  for (const [bundle, files] of Object.entries(bundles)) {
    const dir = path.join(out, bundle);
    rmSync(dir, { recursive: true, force: true });
    for (const file of files) {
      const from = path.join(root, file);
      if (!existsSync(from)) {
        if (optionalFiles.includes(file)) continue;
        throw new Error(`${file} is missing; the ${bundle} bundle needs it`);
      }
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      cpSync(from, path.join(dir, file), {
        recursive: true,
        filter: source => !source.endsWith('.test.mjs'),
      });
    }
  }
  return Object.keys(bundles).map(bundle => path.join(out, bundle));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = process.argv.indexOf('--out');
  const out = path.resolve(at === -1 ? 'journey-bundles' : process.argv[at + 1]);
  for (const dir of pack(path.join(import.meta.dirname, '..', '..'), out)) console.log(dir);
}
