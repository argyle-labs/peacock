import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';

const boardsDir = 'docs/design/boards';
const readme = 'docs/design/README.md';
const manifestFile = 'docs/design/boards.sha256';
const storiesDir = 'docs/stories';
const designLine = /^Design:\s*\[[^\]]*\]\(([^)#\s]+)(?:#([^)\s]+))?\)/m;

export const repoRoot = join(import.meta.dirname, '..', '..');

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const hasAnchor = (board, anchor) =>
  new RegExp(`\\sid="${escapeRegExp(anchor)}"`).test(board);

export const hashOf = text => createHash('sha256').update(text).digest('hex');

export function parseManifest(text) {
  return new Map(
    text
      .split('\n')
      .filter(Boolean)
      .map(line => {
        const [hash, name] = line.split(/\s+/);
        return [name, hash];
      }),
  );
}

export function formatManifest(entries) {
  return [...entries]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, hash]) => `${hash}  ${name}`)
    .join('\n')
    .concat('\n');
}

export function check({ boards, readme: index, manifest, stories }) {
  const problems = [];
  const pages = Object.keys(boards).filter(name => name.endsWith('.dc.html'));
  for (const [story, text] of Object.entries(stories)) {
    const link = text.match(designLine);
    if (!link) {
      if (!story.endsWith('README.md')) problems.push(`${story}: no Design: line`);
      continue;
    }
    const name = basename(link[1]);
    const resolved = posix.normalize(posix.join(posix.dirname(story), link[1]));
    if (resolved !== `${boardsDir}/${name}` || !(name in boards)) {
      problems.push(`${story}: Design link points to missing board ${link[1]}`);
    } else if (!link[2]) {
      problems.push(`${story}: Design link has no #anchor`);
    } else if (!hasAnchor(boards[name], link[2])) {
      problems.push(`${story}: board ${name} has no anchor #${link[2]}`);
    }
  }
  for (const name of pages) {
    if (!index.includes(`\`${name}\``)) problems.push(`${name}: not indexed in ${readme}`);
    const stem = name.replace(/\.dc\.html$/, '');
    if (stem.endsWith('Dark')) {
      if (!(`${stem.slice(0, -4)}.dc.html` in boards))
        problems.push(`${name}: dark twin of missing board ${stem.slice(0, -4)}.dc.html`);
    } else if (!(`${stem}Dark.dc.html` in boards)) {
      problems.push(`${name}: missing dark pair ${stem}Dark.dc.html`);
    }
  }
  const expected = parseManifest(manifest);
  for (const [name, text] of Object.entries(boards)) {
    if (!expected.has(name)) {
      problems.push(
        `${name}: not in ${manifestFile}; if it is intended, run npm run design:accept ${name}`,
      );
    } else if (expected.get(name) !== hashOf(text)) {
      problems.push(
        `${name}: this board changed; if the change is intended, run npm run design:accept ${name}`,
      );
    }
  }
  for (const name of expected.keys()) {
    if (!(name in boards)) {
      problems.push(
        `${name}: board is gone; if the removal is intended, run npm run design:accept ${name}`,
      );
    }
  }
  return problems;
}

export function load(root) {
  const dir = join(root, boardsDir);
  const boards = Object.fromEntries(
    readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(({ name }) => [name, readFileSync(join(dir, name), 'utf8')]),
  );
  const stories = {};
  const walk = d => {
    for (const entry of readdirSync(join(root, d), { withFileTypes: true })) {
      const path = `${d}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.md')) stories[path] = readFileSync(join(root, path), 'utf8');
    }
  };
  walk(storiesDir);
  const manifestPath = join(root, manifestFile);
  return {
    boards,
    stories,
    readme: readFileSync(join(root, readme), 'utf8'),
    manifest: existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8') : '',
  };
}

export function accept(root, names) {
  const { boards, manifest } = load(root);
  const entries = parseManifest(manifest);
  for (const name of names.map(n => basename(n))) {
    if (name in boards) entries.set(name, hashOf(boards[name]));
    else entries.delete(name);
  }
  writeFileSync(join(root, manifestFile), formatManifest(entries));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = check(load(repoRoot));
  for (const problem of problems) console.error(problem);
  if (problems.length) {
    console.error(`${problems.length} design problem(s)`);
    process.exit(1);
  }
}
