import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCoverage, loadSteps, repoRoot } from './registry.mjs';

const nativeRepos = { ios: 'argyle-labs/orca-ios', android: 'argyle-labs/orca-android' };
const states = new Set(['spec', 'pending']);
const nativeStates = new Set([...states, 'scaffolded', 'done']);
const trackedException = /^https:\/\/gitea\.scottkey\.me\/argyle-labs\/[a-z0-9-]+\/issues\/\d+$/;
const built = new Set(['spec', 'done']);

/**
 * @param {unknown} path
 * @param {'state' | 'exception'} key
 */
function field(path, key) {
  if (!path || typeof path !== 'object' || !(key in path)) return undefined;
  const value = /** @type {Record<string, unknown>} */ (path)[key];
  return value === undefined || typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * @param {string} id
 * @param {string} platform
 * @param {unknown} path
 * @param {unknown} web
 * @param {unknown} status
 */
function nativeProblems(id, platform, path, web, status) {
  const state = field(path, 'state') ?? 'missing';
  const exception = field(path, 'exception');
  const problems = [];
  if (status === 'done' && !built.has(state))
    problems.push(`${id}: marked done but the ${platform} path is ${state}`);
  if (exception !== undefined && !trackedException.test(exception))
    problems.push(`${id}: ${platform}.exception must be a ${String(trackedException)} issue URL`);
  if (platform in nativeRepos && field(web, 'state') === 'spec' && !built.has(state) && exception === undefined)
    problems.push(
      `${id}: web screen exists but ${platform} is ${state}; build it or set ${platform}.exception to its tracking issue`,
    );
  return problems;
}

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
      const allowed = platform in nativeRepos ? nativeStates : states;
      if (!path || !allowed.has(path.state)) {
        problems.push(`${id}: ${platform} state must be ${[...allowed].join(' or ')}`);
        continue;
      }
      problems.push(...nativeProblems(id, platform, path, entry.web, entry.status));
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
