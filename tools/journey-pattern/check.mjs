import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { missingContent } from '../journeys/compare.mjs';
import { staleWireframes, svgState } from './wireframe.mjs';

export const PATTERN = 1;
export const platformNames = ['web', 'ios', 'android', 'macos', 'tui'];
export const tiers = ['mvp', 'post-mvp', '1.0', 'later'];
const statuses = ['proposed', 'decided'];
const name = /^[a-z0-9-]+$/;
export const STORY_DESIGN = '_story';

const lineOf = (markdown, label) => markdown.split('\n').find(line => line.startsWith(`${label}:`));

export function parsePlatforms(markdown) {
  const line = lineOf(markdown, 'Platforms');
  if (!line) return { platforms: [], errors: ['no Platforms: line'] };
  const names = line
    .slice('Platforms:'.length)
    .split('·')[0]
    .split(',')
    .map(part => part.trim().toLowerCase())
    .filter(Boolean);
  return {
    platforms: names.filter(entry => platformNames.includes(entry)),
    errors: names.filter(entry => !platformNames.includes(entry)).map(entry => `unknown platform "${entry}"`),
  };
}

export function parseScope(markdown) {
  const line = lineOf(markdown, 'Scope');
  if (!line) return { errors: ['no Scope: line'] };
  const [tier, status, rationale] = line
    .slice('Scope:'.length)
    .split('·')
    .map(part => part.trim());
  const errors = [
    ...(tiers.includes(tier) ? [] : [`scope tier "${tier}" is not one of ${tiers.join(', ')}`]),
    ...(statuses.includes(status) ? [] : [`scope status "${status}" is not one of ${statuses.join(', ')}`]),
    ...(rationale ? [] : ['scope has no rationale']),
  ];
  return { tier, status, rationale, errors };
}

// `- <platform> · <step>: <difference>` or `- <platform> · not built: <reason>`
// under `## Platform differences`. A line that is not an entry, an unknown
// platform or a step not in `steps` is an error.
export function parseDifferences(markdown, steps) {
  const lines = markdown.split('\n');
  const start = lines.findIndex(line => line.trim() === '## Platform differences');
  if (start === -1) return { differences: [], errors: [] };
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => line.startsWith('## '));
  const differences = [];
  const errors = [];
  for (const line of (end === -1 ? rest : rest.slice(0, end)).map(text => text.trim()).filter(Boolean)) {
    const match = /^-\s+([^·]+?)\s*·\s*([^:]+?):\s*(.+)$/.exec(line);
    if (!match) {
      errors.push(`platform difference "${line}" is not "- <platform> · <step>: <difference>"`);
      continue;
    }
    const [, platformText, where, text] = match;
    const platform = platformText.toLowerCase();
    const notBuilt = where.toLowerCase() === 'not built';
    if (!platformNames.includes(platform)) errors.push(`platform difference names unknown platform "${platformText}"`);
    else if (!notBuilt && !name.test(where)) errors.push(`platform difference step "${where}" must match ${name}`);
    else if (!notBuilt && steps && !steps.includes(where))
      errors.push(`platform difference step "${where}" is not a step of this story`);
    else differences.push({ platform, step: notBuilt ? undefined : where, notBuilt, text });
  }
  return { differences, errors };
}

export function stepProblems(steps) {
  return Object.entries(steps).flatMap(([story, entry]) =>
    (entry.steps ?? []).flatMap(step => {
      if (step === STORY_DESIGN) return [`${story}: step "${STORY_DESIGN}" is reserved for story-wide designs`];
      return name.test(step) ? [] : [`${story}: step "${step}" must match ${name}`];
    }),
  );
}

export function manifestProblems(manifest, storyIds) {
  const problems = [];
  const names = (field, list) => {
    if (!Array.isArray(list) || !list.length) problems.push(`${field} must be a non-empty list`);
    else for (const entry of list) if (!name.test(entry)) problems.push(`${field} "${entry}" must match ${name}`);
  };
  if (manifest.pattern !== PATTERN) problems.push(`pattern must be ${PATTERN}`);
  if (!platformNames.includes(manifest.platform))
    problems.push(`platform "${manifest.platform}" is not one of ${platformNames.join(', ')}`);
  if (!manifest.label) problems.push('label is missing');
  if (!manifest.repo) problems.push('repo is missing');
  if (!manifest.inputs) problems.push('inputs is missing');
  names('themes', manifest.themes);
  names('viewports', manifest.viewports);
  names('designViewports', manifest.designViewports);
  const viewports = manifest.viewports ?? [];
  for (const viewport of manifest.designViewports ?? [])
    if (!viewports.includes(viewport)) problems.push(`designViewports "${viewport}" is not one of viewports`);
  for (const viewport of viewports) {
    const height = manifest.heights?.[viewport];
    if (!Number.isInteger(height) || height <= 0) problems.push(`heights.${viewport} must be a positive integer`);
  }
  if (!viewports.includes(manifest.primaryViewport))
    problems.push(`primaryViewport "${manifest.primaryViewport}" is not one of viewports`);
  if (!(manifest.themes ?? []).includes(contentTheme(manifest)))
    problems.push(`contentTheme "${contentTheme(manifest)}" is not one of themes`);
  for (const story of manifest.done ?? []) if (!storyIds.includes(story)) problems.push(`done "${story}" is not a story`);
  for (const story of Object.keys(manifest.journeys ?? {}))
    if (!storyIds.includes(story)) problems.push(`journeys "${story}" is not a story`);
  return problems;
}

export const contentTheme = manifest => manifest.contentTheme ?? 'light';

// Every gap in one story on one platform. MVP gaps are errors and later tiers
// warnings, except that a done story must keep every implementation image.
export function storyGaps({
  story,
  tier,
  steps,
  manifest,
  exists,
  readJson,
  wireframe = step => (exists(`docs/wireframes/${story}/${step}.txt`) ? 'fresh' : 'none'),
  gates = {},
  content = {},
}) {
  const errors = [];
  const warnings = [];
  const gap = (fail, message) => (fail ? errors : warnings).push(`${story}: ${message}`);
  const mvp = tier === 'mvp';
  const done = (manifest.done ?? []).includes(story);
  const dir = stage => `docs/journeys/${story}/${stage}`;
  for (const step of steps) {
    const frame = wireframe(step);
    if (frame === 'none') gap(mvp && gates.wireframes === 'fail', `${step}: no wireframe`);
    else if (frame === 'stale') gap(true, `${step}: stale generated SVG`);
    for (const theme of manifest.themes)
      for (const viewport of manifest.designViewports) {
        const own = `${dir('design')}/${step}.${theme}.${viewport}.png`;
        const shared = `${dir('design')}/${STORY_DESIGN}.${theme}.${viewport}.png`;
        if (!exists(own) && !exists(shared)) gap(mvp, `${step}: no ${theme} ${viewport} design`);
      }
    for (const theme of manifest.themes)
      for (const viewport of manifest.viewports)
        if (!exists(`${dir('implementation')}/${step}.${theme}.${viewport}.png`))
          gap(mvp || done, `${step}: no ${theme} ${viewport} implementation`);
    const structure = `${dir('implementation')}/${step}.${contentTheme(manifest)}.${manifest.primaryViewport}.json`;
    if (!exists(structure)) {
      gap(mvp || done, `${step}: no content structure`);
      continue;
    }
    const missing = missingContent(readJson(structure), content.must?.[step] ?? [], content.aliases);
    if (missing.length) gap(mvp, `${step}: required content missing: ${missing.join(', ')}`);
  }
  return { errors, warnings };
}

// A platform dropped from a story needs a `not built` entry, and a story file
// that disappears needs a retired entry.
export function historyProblems({ before, after, retired = {} }) {
  const problems = [];
  for (const [story, platforms] of before) {
    const now = after.get(story);
    if (!now) {
      if (!retired[story]) problems.push(`${story}: deleted or renamed without an entry in journeys/retired.json`);
      continue;
    }
    for (const platform of platforms) {
      if (now.platforms.includes(platform)) continue;
      if (!now.differences.some(entry => entry.notBuilt && entry.platform === platform))
        problems.push(`${story}: ${platform} removed from Platforms without a "${platform} · not built: <reason>" entry`);
    }
  }
  return problems;
}

const readJsonIn = root => file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const readJsonOr = (root, file, fallback) =>
  existsSync(path.join(root, file)) ? readJsonIn(root)(file) : fallback;

export function storyIdsIn(root) {
  const dir = path.join(root, 'docs/stories');
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(entry =>
      readdirSync(path.join(dir, entry.name))
        .filter(file => file.endsWith('.md'))
        .map(file => `${entry.name}/${file.slice(0, -3)}`),
    )
    .sort();
}

// Every story line problem in the shared stories. peacock fails on these, so
// a broken line cannot ship and hide a story from its own platform's gates.
export function storyLineProblems(inputs) {
  const steps = readJsonIn(inputs)('journeys/steps.json');
  return storyIdsIn(inputs).flatMap(story => {
    const markdown = readFileSync(path.join(inputs, 'docs/stories', `${story}.md`), 'utf8');
    return [
      ...parsePlatforms(markdown).errors,
      ...parseScope(markdown).errors,
      ...parseDifferences(markdown, steps[story]?.steps).errors,
    ].map(problem => `${story}: ${problem}`);
  });
}

// Every registered step needs a story-surface mapping, and every mapping a
// registered step, so a story cannot land without its live check.
export function storySurfaceProblems(inputs) {
  const mapping = 'tools/parity/surfaces.json';
  const steps = readJsonIn(inputs)('journeys/steps.json');
  const mapped = readJsonIn(inputs)(mapping).stories;
  return [
    ...Object.entries(steps).flatMap(([story, entry]) =>
      entry.steps
        .filter(step => !mapped[story]?.steps?.[step])
        .map(step => `${story}: ${step} has no mapping in ${mapping}`),
    ),
    ...Object.entries(mapped).flatMap(([story, entry]) =>
      Object.keys(entry.steps)
        .filter(step => !steps[story]?.steps.includes(step))
        .map(step => `${story}: ${step} is mapped in ${mapping} but not in journeys/steps.json`),
    ),
  ];
}

export function check({ inputs, repo }) {
  const errors = [];
  const warnings = [];
  const manifestFile = path.join(repo, 'docs/journeys/platform.json');
  if (!existsSync(manifestFile)) return { errors: ['docs/journeys/platform.json is missing'], warnings };
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const steps = readJsonIn(inputs)('journeys/steps.json');
  const gates = readJsonOr(inputs, 'journeys/gates.json', {});
  const retired = readJsonOr(inputs, 'journeys/retired.json', {});
  const stories = storyIdsIn(inputs).filter(story => !retired[story]);
  errors.push(
    ...manifestProblems(manifest, [...stories, ...Object.keys(retired)]).map(problem => `platform.json: ${problem}`),
  );
  errors.push(...stepProblems(steps).map(problem => `journeys/steps.json: ${problem}`));
  if (errors.length) return { errors, warnings };
  const exists = file => existsSync(path.join(file.startsWith('docs/wireframes/') ? inputs : repo, file));
  for (const story of stories) {
    const markdown = readFileSync(path.join(inputs, 'docs/stories', `${story}.md`), 'utf8');
    const platforms = parsePlatforms(markdown);
    const scope = parseScope(markdown);
    const differences = parseDifferences(markdown, steps[story]?.steps);
    // Another platform's story problems are its own to fix; here they only warn.
    const named = platforms.platforms.includes(manifest.platform);
    (named ? errors : warnings).push(
      ...[...platforms.errors, ...scope.errors, ...differences.errors].map(problem => `${story}: ${problem}`),
    );
    if (!named || scope.errors.length) continue;
    const entry = steps[story];
    if (!entry?.steps?.length) {
      (scope.tier === 'mvp' ? errors : warnings).push(`${story}: no steps in journeys/steps.json`);
      continue;
    }
    const found = storyGaps({
      story,
      tier: scope.tier,
      steps: entry.steps,
      manifest,
      exists,
      readJson: readJsonIn(repo),
      wireframe: step => {
        const source = `docs/wireframes/${story}/${step}.txt`;
        return existsSync(path.join(inputs, source)) ? svgState(inputs, source) : 'none';
      },
      gates,
      content: {
        must: Object.fromEntries(Object.entries(entry.content ?? {}).map(([step, value]) => [step, value.must])),
        aliases: entry.aliases,
      },
    });
    errors.push(...found.errors);
    warnings.push(...found.warnings);
  }
  return { errors, warnings };
}

function storiesAt(root, ref) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  const files = git('ls-tree', '-r', '--name-only', ref, '--', 'docs/stories')
    .split('\n')
    .filter(file => /^docs\/stories\/[^/]+\/[^/]+\.md$/.test(file));
  return new Map(
    files.map(file => [file.slice('docs/stories/'.length, -3), parsePlatforms(git('show', `${ref}:${file}`)).platforms]),
  );
}

export function previousReleaseTag(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const head = git('rev-parse', 'HEAD');
  return git('tag', '--merged', 'HEAD', '--sort=-v:refname')
    .split('\n')
    .filter(tag => /^v\d+\.\d+\.\d+$/.test(tag))
    .find(tag => git('rev-list', '-n', '1', tag) !== head);
}

// A shallow clone can hide every release tag, which would pass the check
// with nothing to compare; it is refused instead.
export function history({ root, since }) {
  const shallow =
    execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim() === 'true';
  if (shallow) return { problems: ['shallow clone: fetch the full history and tags before checking story history'] };
  const tag = since ?? previousReleaseTag(root);
  return tag ? { since: tag, problems: checkHistory({ root, since: tag }) } : { problems: [] };
}

export function checkHistory({ root, since }) {
  const before = storiesAt(root, since);
  const after = new Map(
    storyIdsIn(root).map(story => {
      const markdown = readFileSync(path.join(root, 'docs/stories', `${story}.md`), 'utf8');
      return [story, { platforms: parsePlatforms(markdown).platforms, differences: parseDifferences(markdown).differences }];
    }),
  );
  return historyProblems({ before, after, retired: readJsonOr(root, 'journeys/retired.json', {}) });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const flag = option => {
    const at = process.argv.indexOf(`--${option}`);
    return at === -1 ? undefined : process.argv[at + 1];
  };
  const inputs = path.resolve(flag('inputs') ?? '.');
  if (process.argv[2] === 'stories') {
    const problems = [...storyLineProblems(inputs), ...staleWireframes(inputs), ...storySurfaceProblems(inputs)];
    for (const problem of problems) console.error(`ERROR ${problem}`);
    console.log(`story lines, wireframes and story-surface mappings: ${problems.length} problem(s)`);
    process.exit(problems.length ? 1 : 0);
  }
  if (process.argv[2] === 'history') {
    const { since, problems } = history({ root: inputs, since: flag('since') });
    for (const problem of problems) console.error(`ERROR ${problem}`);
    console.log(
      since ? `stories against ${since}: ${problems.length} problem(s)` : `no previous release tag; ${problems.length} problem(s)`,
    );
    process.exit(problems.length ? 1 : 0);
  }
  const { errors, warnings } = check({ inputs, repo: path.resolve(flag('repo') ?? '.') });
  for (const warning of warnings) console.warn(`WARN ${warning}`);
  for (const error of errors) console.error(`ERROR ${error}`);
  console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);
  process.exit(errors.length ? 1 : 0);
}
