import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { compareCaptures, defaultRoot, parseArgs } from './captures.mjs';
import { describe, verdictOf } from './compare.mjs';
import { encodePng } from './png.mjs';
import {
  stepContent,
  loadChrome,
  loadCoverage,
  loadSteps,
  requiredImageKeys,
  logNotCompared,
  requiredPlatforms,
} from './registry.mjs';
import { renderReport } from './report.mjs';

const { roots, story: only } = parseArgs(process.argv.slice(2));
const steps = loadSteps();
const coverage = loadCoverage();
const chrome = loadChrome();
if (only && !steps[only]) {
  console.error(`no capture steps for "${only}"; stories: ${Object.keys(steps).join(', ')}`);
  process.exit(2);
}
const stories = only ? [only] : Object.keys(steps);
const outDir = only ? join(defaultRoot(), 'compare', only) : join(defaultRoot(), 'compare');
mkdirSync(outDir, { recursive: true });

const save = (name, image) => {
  const path = join(outDir, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng(image));
  return relative(outDir, path);
};

const results = [];
for (const story of stories) {
  logNotCompared(coverage, story);
  const required = requiredPlatforms(coverage[story]);
  const requiredImages = requiredImageKeys(coverage[story]);
  for (const step of steps[story].steps) {
    const result = compareCaptures({
      roots,
      story,
      step,
      required,
      requiredImages,
      ignored: steps[story].ignored?.[step],
      content: stepContent(steps[story], step, chrome),
      steps: steps[story].steps,
      done: coverage[story]?.status === 'done',
    });
    const base = only ? step : `${story}/${step}`;
    results.push({
      story,
      step,
      required: requiredImages,
      verdict: verdictOf(result),
      detail: describe(result),
      missing: result.missing,
      failed: result.failed,
      structural: result.structural,
      images: Object.fromEntries(
        Object.keys(result.normalised).map(name => [
          name,
          save(`${base}/${name}.png`, result.normalised[name]),
        ]),
      ),
      regressions: result.regressions.map(({ platform, ratio, failed, diff }) => ({
        platform,
        ratio,
        failed,
        diff: save(`${base}/${platform}-vs-baseline.png`, diff),
      })),
    });
  }
}

writeFileSync(join(outDir, 'report.json'), JSON.stringify(results, null, 2));
writeFileSync(join(outDir, 'index.html'), renderReport(results));

for (const result of results) {
  console.log(`${result.verdict} ${result.story} ${result.step}: ${result.detail}`);
}
console.log(join(outDir, 'index.html'));
process.exit(results.some(result => result.failed) ? 1 : 0);
