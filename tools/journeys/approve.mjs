import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { captureFile, compareCaptures, parseArgs } from './captures.mjs';
import { describe } from './compare.mjs';
import {
  stepContent,
  loadChrome,
  loadCoverage,
  loadSteps,
  repoRoot,
  baselineName,
  requiredImageKeys,
  logNotCompared,
  requiredPlatforms,
} from './registry.mjs';

// Approves a story only when every step passes the same content and
// self-baseline checks as journeys:compare; otherwise returns the failing
// steps and copies nothing.
export function approvalPlan({
  story,
  steps,
  ignored = {},
  content = () => undefined,
  required,
  requiredImages = required,
  roots,
  destRoot,
  done = false,
  allowNew = false,
  manifest,
}) {
  const failures = steps.flatMap(step => {
    const result = compareCaptures({
      roots,
      story,
      step,
      required,
      requiredImages,
      ignored: ignored[step],
      content: content(step),
      baselines: destRoot,
      steps,
      done,
      allowNew,
      manifest,
    });
    return result.failed ? [`${story} ${step}: ${describe(result)}`] : [];
  });
  // Every required image, plus the structure of each content platform.
  const files = [
    ...requiredImages.map(key => [key, 'png']),
    ...required.map(key => [key, 'json']),
  ];
  const copies = files.flatMap(([platform, extension]) =>
    steps.map(step => ({
      platform,
      step,
      from: captureFile(roots, platform, story, step, extension),
      to: baselineName(destRoot, platform, story, step, extension),
    })),
  );
  return { failures, copies: failures.length ? [] : copies };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { roots, story, allowNew } = parseArgs(process.argv.slice(2));
  const steps = loadSteps();
  if (!story || !steps[story]) {
    console.error(
      `usage: journeys:approve <story> [--new] [--captures <dir>]; stories: ${Object.keys(steps).join(', ')}`,
    );
    process.exit(2);
  }
  logNotCompared(loadCoverage(), story);
  const { failures, copies } = approvalPlan({
    story,
    steps: steps[story].steps,
    ignored: steps[story].ignored,
    content: step => stepContent(steps[story], step, loadChrome()),
    required: requiredPlatforms(loadCoverage()[story]),
    requiredImages: requiredImageKeys(loadCoverage()[story]),
    done: loadCoverage()[story]?.status === 'done',
    allowNew,
    roots,
    destRoot: repoRoot,
  });
  if (failures.length) {
    for (const failure of failures) console.error(`FAIL ${failure}`);
    console.error(`not approved: ${failures.length} step(s) fail the content or baseline check`);
    process.exit(1);
  }
  for (const copy of copies) {
    mkdirSync(dirname(copy.to), { recursive: true });
    copyFileSync(copy.from, copy.to);
  }
  console.log(
    `approved ${copies.length} screenshots and structures for ${story} into docs/journeys and docs/screenshots`,
  );
}
