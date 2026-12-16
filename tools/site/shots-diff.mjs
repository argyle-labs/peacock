import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../story/story.mjs';

const nativeShot = /^docs\/screenshots\/([^/]+)\/([^/]+\/[^/]+)\/([^/]+)\.png$/;
const webShot = /^docs\/journeys\/([^/]+\/[^/]+)\/implementation\/([^/.]+)\.([^/.]+\.[^/.]+)\.png$/;

function shotOf(file) {
  const native = nativeShot.exec(file);
  if (native) return { platform: native[1], story: native[2], step: native[3] };
  const web = webShot.exec(file);
  return web ? { platform: `web.${web[3]}`, story: web[1], step: web[2] } : undefined;
}

export function changedShots(nameStatus) {
  return nameStatus
    .split('\n')
    .filter(Boolean)
    .flatMap(line => {
      const [status, ...files] = line.split('\t');
      const entries =
        status[0] === 'R' ? [['D', files[0]], ['A', files[1]]] : [[status[0] === 'C' ? 'A' : status[0], files.at(-1)]];
      return entries.flatMap(([kind, file]) => {
        const shot = shotOf(file ?? '');
        return shot ? [{ status: kind, file, ...shot }] : [];
      });
    });
}

export function render(changes, { raw, docs, base, head }) {
  if (!changes.length) return 'No journey screenshots changed.\n';
  const image = (sha, file) => `![](${raw}/${sha}/${file})`;
  const lines = ['## Journey screenshots changed', '', '| Story step | Platform | Before | After |', '| --- | --- | --- | --- |'];
  for (const change of changes) {
    const before = change.status === 'A' ? 'new' : image(base, change.file);
    const after = change.status === 'D' ? 'removed' : image(head, change.file);
    const label = `${change.story} · ${change.step}`;
    const step = docs ? `[${label}](${docs}/stories/${change.story}.html#${change.step})` : label;
    lines.push(`| ${step} | ${change.platform} | ${before} | ${after} |`);
  }
  return `${lines.join('\n')}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [baseRef = 'origin/main', headRef = 'HEAD'] = process.argv.slice(2);
  const git = (...args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
  const base = git('merge-base', baseRef, headRef);
  const head = git('rev-parse', headRef);
  const changes = changedShots(git('diff', '--name-status', `${base}..${head}`, '--', 'docs/screenshots', 'docs/journeys'));
  const raw = process.env['SHOTS_RAW_URL'];
  if (!raw) throw new Error('set SHOTS_RAW_URL to the peacock repository raw-commit URL');
  const docs = process.env.SHOTS_DOCS_URL?.replace(/\/+$/, '');
  process.stdout.write(render(changes, { raw, docs, base, head }));
}
