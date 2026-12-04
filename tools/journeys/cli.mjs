import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { captureFile, defaultRoot, parseArgs } from './captures.mjs';
import { compareStep } from './compare.mjs';
import { decodePng, encodePng } from './png.mjs';
import { loadCoverage, loadSteps, platforms, requiredPlatforms } from './registry.mjs';
import { renderReport } from './report.mjs';

const { roots, story: only } = parseArgs(process.argv.slice(2));
const steps = loadSteps();
const coverage = loadCoverage();
if (only && !steps[only]) {
  console.error(`no capture steps for "${only}"; stories: ${Object.keys(steps).join(', ')}`);
  process.exit(2);
}
const stories = only ? [only] : Object.keys(steps);
const outDir = only ? join(defaultRoot(), 'compare', only) : join(defaultRoot(), 'compare');
mkdirSync(outDir, { recursive: true });

const read = file => (file ? decodePng(readFileSync(file)) : undefined);
const readJson = file => (file ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
const save = (name, image) => {
  const path = join(outDir, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng(image));
  return relative(outDir, path);
};

const results = [];
for (const story of stories) {
  const required = requiredPlatforms(coverage[story]);
  for (const step of steps[story].steps) {
    const images = Object.fromEntries(
      platforms.map(platform => [platform, read(captureFile(roots, platform, story, step))]),
    );
    const structures = Object.fromEntries(
      platforms.map(platform => [
        platform,
        readJson(captureFile(roots, platform, story, step, 'json')),
      ]),
    );
    const result = compareStep(images, required, steps[story].ignored?.[step], structures);
    const base = only ? step : `${story}/${step}`;
    results.push({
      story,
      step,
      required,
      missing: result.missing,
      failed: result.failed,
      structural: result.structural,
      images: Object.fromEntries(
        Object.keys(result.normalised).map(name => [
          name,
          save(`${base}/${name}.png`, result.normalised[name]),
        ]),
      ),
      pairs: result.pairs.map(({ a, b, ratio, failed, diff }) => ({
        a,
        b,
        ratio,
        failed,
        diff: save(`${base}/${a}-vs-${b}.png`, diff),
      })),
    });
  }
}

writeFileSync(join(outDir, 'report.json'), JSON.stringify(results, null, 2));
writeFileSync(join(outDir, 'index.html'), renderReport(results));

for (const result of results) {
  const detail = [
    ...result.missing.map(name => `${name} missing`),
    ...result.pairs.map(pair => `${pair.a} vs ${pair.b} ${(pair.ratio * 100).toFixed(2)}%`),
    ...result.structural.flatMap(pair =>
      pair.mismatches.map(mismatch => `${pair.a} vs ${pair.b}: ${mismatch}`),
    ),
  ].join(', ');
  console.log(`${result.failed ? 'FAIL' : 'PASS'} ${result.story} ${result.step}: ${detail}`);
}
console.log(join(outDir, 'index.html'));
process.exit(results.some(result => result.failed) ? 1 : 0);
