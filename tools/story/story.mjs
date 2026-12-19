import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkId, pascalOf, planIos, writeIos } from './ios.mjs';

const templates = path.join(import.meta.dirname, 'templates');
export const repoRoot = path.join(import.meta.dirname, '..', '..');
const app = 'ui/packages/app';
const nativeRepos = { ios: 'argyle-labs/orca-ios', android: 'argyle-labs/orca-android' };
/** @param {string} root */
export const defaultIosRoot = root => path.join(root, '..', 'orca-ios');
export { pascalOf };

/** @param {string} markdown */
export function parseStory(markdown) {
  const lines = markdown.split('\n');
  const title = (lines.find(line => line.startsWith('# ')) ?? '').slice(2).trim();
  const story = (lines.find(line => line.startsWith('As ')) ?? '').trim();
  const criteriaAt = lines.findIndex(line => line.startsWith('## Acceptance criteria'));
  const after = criteriaAt === -1 ? [] : lines.slice(criteriaAt + 1);
  const end = after.findIndex(line => line.startsWith('## '));
  const steps = (end === -1 ? after : after.slice(0, end)).flatMap(line => {
    const match = /^\d+\.\s+(.*)$/.exec(line.trim());
    return match?.[1] ? [match[1]] : [];
  });
  const platformsLine = lines.find(line => line.startsWith('Platforms:')) ?? '';
  const platforms = (/^Platforms:\s*([^·]*)/.exec(platformsLine)?.[1] ?? '')
    .split(',')
    .map(name => name.trim().toLowerCase())
    .filter(Boolean);
  return { title, story, steps, platforms };
}

/**
 * @param {string} template
 * @param {Record<string, string>} values
 */
const fill = (template, values) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[String(key)] ?? '');

/** @param {string} text */
const quoted = text => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** @typedef {{ state?: string, repo?: string, flow?: string, screen?: string, journey?: string, exception?: string }} PlatformPath */
/** @typedef {{ status?: string, web?: PlatformPath, ios?: PlatformPath, android?: PlatformPath, macos?: PlatformPath }} CoverageEntry */
/** @typedef {{ flow?: string, steps?: string[] }} StepsEntry */

/**
 * @template T
 * @param {string} root
 * @param {string} file
 * @returns {Record<string, T>}
 */
function readJson(root, file) {
  const parsed = /** @type {unknown} */ (JSON.parse(readFileSync(path.join(root, file), 'utf8')));
  return /** @type {Record<string, T>} */ (parsed);
}
/**
 * @param {string} root
 * @param {string} file
 * @param {unknown} value
 */
const writeJson = (root, file, value) => {
  writeFileSync(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);
};

/**
 * @template T
 * @param {Record<string, T>} object
 */
const sortedKeys = object =>
  Object.fromEntries(Object.keys(object).sort().map(key => [key, object[key]]));

/**
 * @param {string} root
 * @param {[string, string][]} files
 * @param {Record<string, string>} values
 * @param {string[]} written
 * @param {string[]} skipped
 */
function writeTemplates(root, files, values, written, skipped) {
  for (const [target, template] of files) {
    const file = path.join(root, target);
    if (existsSync(file)) {
      skipped.push(target);
      continue;
    }
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, fill(readFileSync(path.join(templates, `${template}.tmpl`), 'utf8'), values));
    written.push(target);
  }
}

/**
 * @param {string} id
 * @param {string} [root]
 * @param {string} [route]
 * @param {string} [iosRoot]
 */
export function generate(id, root = repoRoot, route = id.split('/')[1] ?? '', iosRoot = defaultIosRoot(root)) {
  if (!id.includes('/')) throw new Error('usage: npm run story <category>/<slug>');
  checkId(id);
  const [category = '', slug = ''] = id.split('/');
  const storyFile = path.join(root, 'docs/stories', category, `${slug}.md`);
  if (!existsSync(storyFile)) throw new Error(`no story at docs/stories/${id}.md`);
  const { title, story, steps } = parseStory(readFileSync(storyFile, 'utf8'));
  const Pascal = pascalOf(slug);
  const screen = `${Pascal}Screen`;
  const journey = `${app}/e2e/journey-${slug}.spec.ts`;
  const stepsFile = 'journeys/steps.json';
  /** @type {Record<string, StepsEntry>} */
  const registry = readJson(root, stepsFile);
  const coverageFile = 'journeys/coverage.json';
  /** @type {Record<string, CoverageEntry>} */
  const coverage = readJson(root, coverageFile);
  const iosState = coverage[id]?.ios?.state ?? 'pending';
  const ios =
    iosState === 'pending'
      ? planIos({ id, storiesRoot: root, iosRoot, title, steps: registry[id]?.steps ?? ['result'] })
      : undefined;

  const values = {
    id,
    category,
    slug,
    route,
    Pascal,
    title: quoted(title),
    story: quoted(story),
    steps: steps
      .map(
        (step, index) =>
          `    await test.step('criterion ${index + 1}: ${quoted(step)}', async () => {\n      notAsserted(${index + 1});\n    });`,
      )
      .join('\n'),
  };
  /** @type {[string, string][]} */
  const files = [
    [`${app}/src/lib/screens/${category}/${screen}.svelte`, 'Screen.svelte'],
    [`${app}/src/lib/screens/${category}/${screen}.stories.svelte`, 'Screen.stories.svelte'],
    [`${app}/src/routes/${route}/+page.svelte`, 'page.svelte'],
    [`${app}/src/routes/${route}/+page.ts`, 'page.ts'],
    [journey, 'journey.spec.ts'],
  ];
  /** @type {string[]} */
  const written = [];
  /** @type {string[]} */
  const skipped = [];
  writeTemplates(root, files, values, written, skipped);

  if (registry[id]) skipped.push(`${stepsFile} (${id})`);
  else {
    writeJson(root, stepsFile, sortedKeys({ ...registry, [id]: { flow: slug, steps: ['result'] } }));
    written.push(`${stepsFile} (${id})`);
  }

  if (ios?.files.length) written.push(...writeIos(iosRoot, ios.files));
  else skipped.push(`orca-ios ${ios?.screenFile ?? `(ios is ${iosState})`}`);

  /** @param {'ios' | 'android'} platform */
  const native = platform => ({
    state: 'pending',
    repo: nativeRepos[platform],
    flow: `${slug}.yaml`,
    screen,
    ...coverage[id]?.[platform],
  });
  const entry = {
    ...coverage[id],
    status: coverage[id]?.status ?? 'in-progress',
    web: { ...coverage[id]?.web, state: 'spec', journey: coverage[id]?.web?.journey ?? journey, screen },
    ios: { ...native('ios'), ...(ios?.files.length ? { state: 'scaffolded' } : {}) },
    android: native('android'),
  };
  if (JSON.stringify(entry) === JSON.stringify(coverage[id])) skipped.push(`${coverageFile} (${id})`);
  else {
    writeJson(root, coverageFile, sortedKeys({ ...coverage, [id]: entry }));
    written.push(`${coverageFile} (${id})`);
  }
  return { written, skipped };
}

/**
 * @param {string[]} args
 * @param {string} name
 */
export function optionAt(args, name) {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const value = args[at + 1];
  if (value === undefined || value.startsWith('--')) throw new Error(`${name} needs a value`);
  args.splice(at, 2);
  return value;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const route = optionAt(args, '--route');
  const ios = optionAt(args, '--ios') ?? process.env['ORCA_IOS'];
  const { written, skipped } = generate(args[0] ?? '', repoRoot, route, ios ? path.resolve(ios) : undefined);
  for (const file of written) console.log(`wrote ${file}`);
  for (const file of skipped) console.log(`skipped ${file}`);
}
