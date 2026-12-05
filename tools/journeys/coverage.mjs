import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCoverage, loadSteps, repoRoot } from './registry.mjs';

const nativeRepos = { ios: 'argyle-labs/orca-ios', android: 'argyle-labs/orca-android' };
const states = new Set(['spec', 'pending']);

export function storyIds(root) {
  const dir = join(root, 'docs/stories');
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(entry =>
      readdirSync(join(dir, entry.name))
        .filter(name => name.endsWith('.md'))
        .map(name => `${entry.name}/${name.slice(0, -3)}`),
    )
    .sort();
}

export function check({ coverage, steps, stories, exists }) {
  const problems = [];
  for (const id of stories) if (!coverage[id]) problems.push(`${id}: no entry in coverage.json`);
  for (const [id, entry] of Object.entries(coverage)) {
    if (!stories.includes(id)) problems.push(`${id}: no story docs/stories/${id}.md`);
    if (!['done', 'in-progress'].includes(entry.status))
      problems.push(`${id}: status must be done or in-progress`);
    for (const platform of ['web', 'ios', 'android', 'macos']) {
      const path = entry[platform];
      if (!path || !states.has(path.state)) {
        problems.push(`${id}: ${platform} state must be spec or pending`);
        continue;
      }
      if (entry.status === 'done' && path.state === 'pending')
        problems.push(`${id}: marked done but the ${platform} path is pending`);
      if (platform === 'macos' && !path.screen) problems.push(`${id}: macos needs a screen`);
      if (platform === 'macos' && path.state !== 'pending' && !path.repo && !path.flow)
        problems.push(`${id}: macos must be pending until a macOS repo or flow exists`);
      if (nativeRepos[platform] && path.repo !== nativeRepos[platform])
        problems.push(`${id}: ${platform} repo must be ${nativeRepos[platform]}`);
      if (nativeRepos[platform] && (!path.flow || !path.screen))
        problems.push(`${id}: ${platform} needs a flow and a screen`);
    }
    if (entry.web?.state === 'spec') {
      if (!exists(entry.web.journey))
        problems.push(`${id}: web journey ${entry.web.journey} is missing`);
      if (!steps[id]) problems.push(`${id}: web journey has no steps in journeys/steps.json`);
    }
  }
  for (const [id, entry] of Object.entries(steps)) {
    if (!coverage[id]) problems.push(`${id}: steps.json names a story with no coverage entry`);
    for (const step of entry.steps) {
      if (!entry.content?.[step]?.must?.length)
        problems.push(`${id}: step ${step} declares no required content`);
    }
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = check({
    coverage: loadCoverage(),
    steps: loadSteps(),
    stories: storyIds(repoRoot),
    exists: file => existsSync(join(repoRoot, file)),
  });
  for (const problem of problems) console.error(problem);
  if (problems.length) {
    console.error(`${problems.length} coverage problem(s)`);
    process.exit(1);
  }
}
