import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { storyIds } from '../journeys/coverage.mjs';
import { approvedShot, captureName, webContentVariant } from '../journeys/registry.mjs';
import { renderBoards } from './boards.mjs';
import { collect, milestones } from '../story/scope.mjs';
import { parseStory, repoRoot } from '../story/story.mjs';

const platforms = [
  { key: 'web', label: 'Web' },
  { key: 'ios', label: 'iOS' },
  { key: 'android', label: 'Android' },
  { key: 'macos', label: 'macOS' },
];

export const boardsDir = 'docs/design/boards';
export const repoUrl = () => {
  const gitea = process.env['GITEA_URL'];
  if (!gitea) throw new Error('set GITEA_URL to the Gitea base URL hosting the peacock repository');
  return `${gitea.replace(/\/+$/, '')}/${process.env['GITHUB_REPOSITORY'] ?? 'argyle-labs/peacock'}`;
};
const boardSource = ref => `${repoUrl()}/src/commit/${ref}/docs/design/boards`;

export const escape = text =>
  String(text).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const style = `body{font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:1280px;padding:0 1rem;color:#1d1d1f}
a{color:#0a5bd8}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:.3rem .6rem;text-align:left}
.shots{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem}.shots figure{margin:0}
.shots img{width:100%;border:1px solid #ddd}.missing{aspect-ratio:390/844;display:grid;place-items:center;background:#f3f3f3;color:#888;border:1px dashed #ccc}
.board{max-width:100%;border:1px solid #ddd}.tier{display:inline-block;padding:0 .5rem;border-radius:1rem;background:#eef}nav{margin-bottom:1rem}`;

const page = (title, depth, body) => {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escape(title)} · peacock journeys</title>
<link rel="stylesheet" href="${up}style.css"></head><body>
<nav><a href="${up}index.html">Journeys</a> · <a href="${up}milestones.html">Milestones</a> · <a href="${up}categories.html">Categories</a> · <a href="/storybook/">Storybook</a> · <a href="/docs">API</a></nav>
${body}
</body></html>
`;
};

// Board names and anchors become file names and CSS selectors in the render.
const boardName = /^[A-Za-z0-9]+\.dc\.html$/;
const anchorName = /^[a-z0-9-]+$/;

function designLink(markdown, id) {
  const match = /^Design:\s*\[([^\]]+)\]\(([^)#]+)#([^)]+)\)/m.exec(markdown);
  if (!match) return undefined;
  const board = path.basename(match[2]);
  const anchor = match[3];
  if (!boardName.test(board)) throw new Error(`${id}: design board ${board} must match ${boardName}`);
  if (!anchorName.test(anchor)) throw new Error(`${id}: design anchor ${anchor} must match ${anchorName}`);
  return { label: match[1], board, anchor, image: `boards/${board.replace(/\.dc\.html$/, '')}-${anchor}.png` };
}

// Screenshots come from the approved baselines, or from a capture root.
export function build({ root, ref, captures }) {
  const read = file => readFileSync(path.join(root, file), 'utf8');
  const exists = file => existsSync(path.join(root, file));
  const steps = JSON.parse(read('journeys/steps.json'));
  const coverage = JSON.parse(read('journeys/coverage.json'));
  const manifest = JSON.parse(read('docs/journeys/platform.json'));
  const stories = storyIds(root);
  const screens = collect({ stories, read, coverage, steps, exists });
  const files = new Map();
  const images = [];
  const boards = new Map();

  for (const screen of screens) {
    const markdown = read(`docs/stories/${screen.id}.md`);
    const story = parseStory(markdown);
    const design = designLink(markdown, screen.id);
    if (design) boards.set(design.image, design);
    const depth = 2;
    const up = '../'.repeat(depth);
    const names = steps[screen.id]?.steps ?? [];
    const stepBlocks = names.length
      ? names.map(step => {
          const figures = platforms.map(({ key, label }) => {
            const variant = key === 'web' ? webContentVariant(manifest) : key;
            const source = captures
              ? path.relative(root, captureName(path.resolve(root, captures), variant, screen.id, step))
              : approvedShot(key, screen.id, step, manifest);
            if (!exists(source)) return `<figure><div class="missing">not built</div><figcaption>${escape(label)}</figcaption></figure>`;
            const target = `shots/${key}/${screen.id}/${step}.png`;
            images.push([source, target]);
            return `<figure><img src="${escape(`${up}${target}`)}" alt="${escape(`${label} ${step}`)}"><figcaption>${escape(label)}</figcaption></figure>`;
          });
          return `<h3 id="${escape(step)}">${escape(step)}</h3>\n<div class="shots">${figures.join('')}</div>`;
        })
      : ['<p>No journey steps yet.</p>'];
    const body = [
      `<h1>${escape(story.title)}</h1>`,
      `<p>${escape(story.story)}</p>`,
      screen.scope
        ? `<p><span class="tier">${escape(screen.scope.tier)}</span> ${escape(screen.scope.status)} · ${escape(screen.scope.rationale)}</p>`
        : '',
      design
        ? `<p>Design: <a href="${escape(`${boardSource(ref)}/${design.board}`)}">${escape(design.label)}</a></p>\n<img class="board" src="${escape(`${up}${design.image}`)}" alt="${escape(`${design.label} design`)}">`
        : '',
      '<h2>Acceptance criteria</h2>',
      `<ol>${story.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>`,
      '<h2>Journey</h2>',
      ...stepBlocks,
    ].join('\n');
    files.set(`stories/${screen.id}.html`, page(story.title, depth, body));
  }

  const row = screen =>
    `<tr><td><a href="stories/${escape(screen.id)}.html">${escape(screen.title)}</a></td><td>${escape(screen.scope?.tier ?? '')}</td>${platforms
      .map(({ key }) => `<td>${escape(screen.states[key])}</td>`)
      .join('')}</tr>`;
  const table = list =>
    `<table><tr><th>Story</th><th>Tier</th>${platforms.map(({ label }) => `<th>${label}</th>`).join('')}</tr>${list.map(row).join('')}</table>`;

  const milestoneBody = milestones.map(({ tier, title, exit }) => {
    const inTier = screens.filter(screen => screen.scope?.tier === tier);
    const progress = platforms
      .map(({ key, label }) => `${inTier.filter(s => s.states[key] === 'captured').length}/${inTier.length} ${label}`)
      .join(', ');
    return [
      `<h2>${escape(title)}</h2>`,
      `<ol>${exit.map(item => `<li>${escape(item)}</li>`).join('')}</ol>`,
      `<p>Captured: ${progress}</p>`,
      inTier.length ? table(inTier) : '<p>No stories.</p>',
    ].join('\n');
  });
  files.set('milestones.html', page('Milestones', 0, `<h1>Milestones</h1>\n${milestoneBody.join('\n')}`));

  const categories = [...new Set(screens.map(screen => screen.id.split('/')[0]))];
  const categoryBody = categories.map(
    category => `<h2>${escape(category)}</h2>\n${table(screens.filter(s => s.id.startsWith(`${category}/`)))}`,
  );
  files.set('categories.html', page('Categories', 0, `<h1>Categories</h1>\n${categoryBody.join('\n')}`));

  files.set(
    'index.html',
    page(
      'Journeys',
      0,
      `<h1>peacock journeys</h1>
<ul>
<li><a href="milestones.html">Scope milestones</a>: MVP, Post-MVP and 1.0 exit criteria with per-platform progress</li>
<li><a href="categories.html">User stories and journeys</a> by category, each with its design and screenshots per step</li>
<li><a href="/storybook/">Storybook</a>: the component library</li>
<li><a href="/docs">API reference</a>: orca's OpenAPI reference</li>
</ul>`,
    ),
  );
  files.set('style.css', `${style}\n`);
  return { files, images, boards: [...boards.values()] };
}

export function inside(out, file) {
  const target = path.resolve(out, file);
  if (!target.startsWith(`${path.resolve(out)}${path.sep}`)) throw new Error(`${file} resolves outside ${out}`);
  return target;
}

export async function write(root, out, { ref, captures, render = renderBoards }) {
  const { files, images, boards } = build({ root, ref, captures });
  rmSync(out, { recursive: true, force: true });
  for (const [file, text] of files) {
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    writeFileSync(path.join(out, file), text);
  }
  for (const [source, target] of images) {
    mkdirSync(path.dirname(path.join(out, target)), { recursive: true });
    cpSync(path.join(root, source), path.join(out, target));
  }
  mkdirSync(path.join(out, 'boards'), { recursive: true });
  await render(
    path.join(root, boardsDir),
    boards.map(({ board, anchor, image }) => ({ board, anchor, target: inside(out, image) })),
  );
  return files.size;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const flag = name => {
    const at = process.argv.indexOf(name);
    return at === -1 ? undefined : process.argv[at + 1];
  };
  const out = path.resolve(flag('--out') ?? path.join(repoRoot, 'site-dist'));
  const ref = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
  const pages = await write(repoRoot, out, { ref, captures: flag('--captures') });
  console.log(`wrote ${pages} pages to ${out}`);
}
