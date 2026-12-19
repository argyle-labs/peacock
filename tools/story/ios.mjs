import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const templates = path.join(import.meta.dirname, 'templates');
const sources = 'Packages/OrcaKit/Sources';
const orcaUI = `${sources}/OrcaUI`;
const orcaKit = `${sources}/OrcaKit`;
export const destinationsFile = 'destinations.json';
export const destinationFile = `${orcaUI}/Destination.swift`;

export const storyId = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/;
const stepName = /^[a-z0-9-]+$/;
const swiftKeywords = new Set(
  'associatedtype borrowing class consuming deinit enum extension fileprivate func import init inout internal let nonisolated open operator package private precedencegroup protocol public rethrows static struct subscript typealias var break case catch continue default defer do else fallthrough for guard if in repeat return throw switch where while any as await false is nil self super throws true try'.split(
    ' ',
  ),
);

/** @param {string} slug */
export const pascalOf = slug =>
  slug
    .split('-')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
/** @param {string} slug */
const camelOf = slug => pascalOf(slug).replace(/^./, first => first.toLowerCase());
/** @param {string} text */
const swiftQuoted = text => text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * @param {string} template
 * @param {Record<string, string>} values
 */
const fill = (template, values) =>
  readFileSync(path.join(templates, `${template}.tmpl`), 'utf8').replace(
    /\{\{(\w+)\}\}/g,
    (_, key) => values[String(key)] ?? '',
  );

/** @param {string} id */
export function checkId(id) {
  if (!storyId.test(id)) throw new Error(`story id ${id} must match ${String(storyId)}`);
  const [, slug = ''] = id.split('/');
  if (swiftKeywords.has(camelOf(slug))) throw new Error(`story ${id} names the Swift keyword ${camelOf(slug)}`);
}

/**
 * @param {string} iosRoot
 * @param {string} name
 */
function declares(iosRoot, name) {
  const dir = path.join(iosRoot, sources);
  if (!existsSync(dir)) return false;
  const declaration = new RegExp(`\\b(class|struct|enum|protocol|actor|typealias)\\s+${name}\\b`);
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.swift'))
    .some(entry => declaration.test(readFileSync(path.join(entry.parentPath, entry.name), 'utf8')));
}

/**
 * @param {string} storiesRoot
 * @param {string} id
 */
function titleOf(storiesRoot, id) {
  const line = readFileSync(path.join(storiesRoot, 'docs/stories', `${id}.md`), 'utf8')
    .split('\n')
    .find(text => text.startsWith('# '));
  return (line ?? '').slice(2).trim();
}

/**
 * @param {string} storiesRoot
 * @param {string[]} ids
 */
export function destinationSwift(storiesRoot, ids) {
  if (!ids.length) return fill('Destination.empty.swift', {});
  const stories = ids.map(id => {
    const [, slug = ''] = id.split('/');
    return { id, title: swiftQuoted(titleOf(storiesRoot, id)), name: camelOf(slug), screen: `${pascalOf(slug)}Screen` };
  });
  const names = stories.map(story => story.name);
  const clash = names.find((name, index) => names.indexOf(name) !== index);
  if (clash) throw new Error(`two stories share the Swift case ${clash}`);
  /** @param {(story: (typeof stories)[number]) => string} line */
  const arms = line => stories.map(story => `        case .${story.name}: ${line(story)}`).join('\n');
  return fill('Destination.swift', {
    cases: stories.map(story => `    case ${story.name}\n`).join(''),
    stories: arms(story => `"${story.id}"`),
    titles: arms(story => `"${story.title}"`),
    screens: arms(story => `${story.screen}(client: client)`),
  });
}

/**
 * @param {string} iosRoot
 * @returns {string[]}
 */
function readDestinations(iosRoot) {
  const file = path.join(iosRoot, destinationsFile);
  if (!existsSync(file)) throw new Error(`no ${destinationsFile} in ${iosRoot}`);
  const parsed = /** @type {unknown} */ (JSON.parse(readFileSync(file, 'utf8')));
  const ids = Array.isArray(parsed) ? parsed.map(String) : [];
  if (!Array.isArray(parsed) || !ids.every(id => storyId.test(id)))
    throw new Error(`${destinationsFile} must be a list of story ids`);
  return ids;
}

/** @param {{ id: string, storiesRoot: string, iosRoot: string, title: string, steps: string[] }} story */
export function planIos({ id, storiesRoot, iosRoot, title, steps }) {
  checkId(id);
  if (!existsSync(path.join(iosRoot, 'project.yml')))
    throw new Error(`no orca-ios checkout at ${iosRoot}: pass --ios <path>`);
  const bad = steps.find(step => !stepName.test(step));
  if (bad !== undefined) throw new Error(`step name ${JSON.stringify(bad)} must match ${String(stepName)}`);
  const [category = '', slug = ''] = id.split('/');
  const Category = pascalOf(category);
  const Pascal = pascalOf(slug);
  const screenFile = `${orcaUI}/${Category}/${Pascal}Screen.swift`;
  /** @type {[string, string][]} */
  const none = [];
  if (existsSync(path.join(iosRoot, screenFile))) return { screenFile, files: none };
  for (const name of [Pascal, `${Pascal}Screen`])
    if (declares(iosRoot, name)) throw new Error(`orca-ios already declares ${name}`);
  const flowFile = `maestro/${slug}.yaml`;
  const modelFile = `${orcaKit}/${Category}/${Pascal}.swift`;
  for (const file of [flowFile, modelFile])
    if (existsSync(path.join(iosRoot, file))) throw new Error(`orca-ios already has ${file}`);

  const ids = readDestinations(iosRoot);
  const current = path.join(iosRoot, destinationFile);
  if (existsSync(current) && readFileSync(current, 'utf8') !== destinationSwift(storiesRoot, ids))
    throw new Error(`${destinationFile} differs from ${destinationsFile}: it is generated, fix the drift first`);
  const next = [...new Set([...ids, id])].sort();

  const values = { category, slug, Pascal, swiftTitle: swiftQuoted(title) };
  /** @type {[string, string][]} */
  const files = [
    [screenFile, fill('Screen.swift', values)],
    [modelFile, fill('ViewModel.swift', values)],
    [flowFile, fill('flow.yaml', { ...values, shots: steps.map(step => `- takeScreenshot: ${step}`).join('\n') })],
    [destinationsFile, `${JSON.stringify(next, null, 2)}\n`],
    [destinationFile, destinationSwift(storiesRoot, next)],
  ];
  return { screenFile, files };
}

/**
 * @param {string} iosRoot
 * @param {[string, string][]} files
 */
export function writeIos(iosRoot, files) {
  for (const [target, content] of files) {
    mkdirSync(path.dirname(path.join(iosRoot, target)), { recursive: true });
    writeFileSync(path.join(iosRoot, target), content);
  }
  return files.map(([target]) => `orca-ios/${target}`);
}
