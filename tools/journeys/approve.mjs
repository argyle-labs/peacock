import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { captureFile, parseArgs } from './captures.mjs';
import { loadCoverage, loadSteps, repoRoot, requiredPlatforms } from './registry.mjs';

export function approvalCopies({ story, steps, required, roots, destRoot }) {
  return required.flatMap(platform =>
    steps.map(step => ({
      platform,
      step,
      from: captureFile(roots, platform, story, step),
      to: join(destRoot, platform, story, `${step}.png`),
    })),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { roots, story } = parseArgs(process.argv.slice(2));
  const steps = loadSteps();
  if (!story || !steps[story]) {
    console.error(
      `usage: journeys:approve <story> [--captures <dir>]; stories: ${Object.keys(steps).join(', ')}`,
    );
    process.exit(2);
  }
  const copies = approvalCopies({
    story,
    steps: steps[story].steps,
    required: requiredPlatforms(loadCoverage()[story]),
    roots,
    destRoot: join(repoRoot, 'docs', 'screenshots'),
  });
  const missing = copies.filter(copy => !copy.from);
  if (missing.length) {
    for (const copy of missing) console.error(`missing ${copy.platform}/${story}/${copy.step}.png`);
    process.exit(1);
  }
  for (const copy of copies) {
    mkdirSync(dirname(copy.to), { recursive: true });
    copyFileSync(copy.from, copy.to);
  }
  console.log(`approved ${copies.length} screenshots for ${story} into docs/screenshots`);
}
