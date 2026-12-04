import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const templates = path.join(import.meta.dirname, 'templates');
export const repoRoot = path.join(import.meta.dirname, '..', '..');
const app = 'ui/packages/app';
const nativeRepos = { ios: 'argyle-labs/orca-ios', android: 'argyle-labs/orca-android' };

const words = slug => slug.split(/[^a-zA-Z0-9]+/).filter(Boolean);
const capital = word => word[0].toUpperCase() + word.slice(1);
export const pascalOf = slug => words(slug).map(capital).join('');

export function parseStory(markdown) {
  const lines = markdown.split('\n');
  const title = (lines.find(line => line.startsWith('# ')) ?? '').slice(2).trim();
  const story = (lines.find(line => line.startsWith('As ')) ?? '').trim();
  const criteriaAt = lines.findIndex(line => line.startsWith('## Acceptance criteria'));
  const after = criteriaAt === -1 ? [] : lines.slice(criteriaAt + 1);
  const end = after.findIndex(line => line.startsWith('## '));
  const steps = (end === -1 ? after : after.slice(0, end)).flatMap(line => {
    const match = /^\d+\.\s+(.*)$/.exec(line.trim());
    return match ? [match[1]] : [];
  });
  const platformsLine = lines.find(line => line.startsWith('Platforms:')) ?? '';
  const platforms = (/^Platforms:\s*([^·]*)/.exec(platformsLine)?.[1] ?? '')
    .split(',')
    .map(name => name.trim().toLowerCase())
    .filter(Boolean);
  return { title, story, steps, platforms };
}

const fill = (template, values) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');

const quoted = text => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const readJson = (root, file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const writeJson = (root, file, value) =>
  writeFileSync(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);

const sortedKeys = object =>
  Object.fromEntries(Object.keys(object).sort().map(key => [key, object[key]]));

export function generate(id, root = repoRoot, route = id.split('/')[1]) {
  const [category, slug] = id.split('/');
  if (!category || !slug) throw new Error('usage: npm run story <category>/<slug>');
  const storyFile = path.join(root, 'docs/stories', category, `${slug}.md`);
  if (!existsSync(storyFile)) throw new Error(`no story at docs/stories/${id}.md`);
  const { title, story, steps } = parseStory(readFileSync(storyFile, 'utf8'));
  const Pascal = pascalOf(slug);
  const screen = `${Pascal}Screen`;
  const journey = `${app}/e2e/journey-${slug}.spec.ts`;
  const values = {
    id,
    category,
    Category: pascalOf(category),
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
  const files = [
    [`${app}/src/lib/screens/${category}/${screen}.svelte`, 'Screen.svelte'],
    [`${app}/src/lib/screens/${category}/${screen}.stories.svelte`, 'Screen.stories.svelte'],
    [`${app}/src/routes/${route}/+page.svelte`, 'page.svelte'],
    [`${app}/src/routes/${route}/+page.ts`, 'page.ts'],
    [journey, 'journey.spec.ts'],
  ];
  const written = [];
  const skipped = [];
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

  const stepsFile = 'journeys/steps.json';
  const registry = readJson(root, stepsFile);
  if (registry[id]) skipped.push(`${stepsFile} (${id})`);
  else {
    writeJson(root, stepsFile, sortedKeys({ ...registry, [id]: { flow: slug, steps: ['result'] } }));
    written.push(`${stepsFile} (${id})`);
  }

  const coverageFile = 'journeys/coverage.json';
  const coverage = readJson(root, coverageFile);
  const native = platform => ({
    state: 'pending',
    repo: nativeRepos[platform],
    flow: `${slug}.yaml`,
    screen,
    ...coverage[id]?.[platform],
  });
  const entry = {
    status: coverage[id]?.status ?? 'in-progress',
    web: { ...coverage[id]?.web, state: 'spec', journey: coverage[id]?.web?.journey ?? journey, screen },
    ios: native('ios'),
    android: native('android'),
  };
  if (JSON.stringify(entry) === JSON.stringify(coverage[id])) skipped.push(`${coverageFile} (${id})`);
  else {
    writeJson(root, coverageFile, sortedKeys({ ...coverage, [id]: entry }));
    written.push(`${coverageFile} (${id})`);
  }
  return { written, skipped };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const routeAt = args.indexOf('--route');
  const route = routeAt === -1 ? undefined : args.splice(routeAt, 2)[1];
  const { written, skipped } = generate(args[0] ?? '', repoRoot, route);
  for (const file of written) console.log(`wrote ${file}`);
  for (const file of skipped) console.log(`skipped ${file}`);
}
