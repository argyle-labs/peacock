import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FONT_SIZE = 14;
const CHAR_WIDTH = 8.4;
const LINE_HEIGHT = 18;
const PAD = 12;

const TAB_STOP = 4;

const escape = text => text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// East Asian wide and fullwidth characters and emoji take two monospace columns.
const wide = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
export const columnsOf = line => [...line].reduce((sum, char) => sum + (wide.test(char) ? 2 : 1), 0);

const expandTabs = line => {
  let out = '';
  for (const char of line) out += char === '\t' ? ' '.repeat(TAB_STOP - (columnsOf(out) % TAB_STOP)) : char;
  return out;
};

// Line endings to \n, tabs to spaces, and any other C0 control character to
// U+FFFD, which XML 1.0 cannot carry.
export const cleanLines = text =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/\n+$/, '')
    .split('\n')
    .map(line => expandTabs(line).replace(/[\u0000-\u0008\u000b-\u001f]/g, '\ufffd'));

// A frame's text, line for line, as monospace SVG text. The output depends on
// the text alone, so re-rendering an unchanged frame gives the same bytes.
export function renderWireframe(text) {
  const lines = cleanLines(text);
  const columns = Math.max(1, ...lines.map(columnsOf));
  const width = Math.ceil(columns * CHAR_WIDTH + 2 * PAD);
  const height = lines.length * LINE_HEIGHT + 2 * PAD;
  const rows = lines.map(
    (line, index) =>
      `<text x="${PAD}" y="${PAD + (index + 1) * LINE_HEIGHT - 4}" xml:space="preserve">${escape(line)}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#ffffff"/>
<g font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${FONT_SIZE}" fill="#1d1d1f">
${rows.join('\n')}
</g>
</svg>
`;
}

// Every `docs/wireframes/<cat>/<slug>/<step>.txt` under `root`.
export function wireframeSources(root) {
  const base = path.join(root, 'docs/wireframes');
  const dirs = dir => readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory());
  return dirs(base).flatMap(cat =>
    dirs(path.join(base, cat.name)).flatMap(slug =>
      readdirSync(path.join(base, cat.name, slug.name))
        .filter(file => file.endsWith('.txt'))
        .map(file => `docs/wireframes/${cat.name}/${slug.name}/${file}`),
    ),
  );
}

// A source's generated SVG: `fresh`, or `stale` when missing or different
// from a fresh render. Drift in a generated file always fails; whether a step
// may lack a wireframe at all is the wireframes gate's call.
export function svgState(root, source) {
  const expected = renderWireframe(readFileSync(path.join(root, source), 'utf8'));
  try {
    return readFileSync(path.join(root, source.replace(/\.txt$/, '.svg')), 'utf8') === expected ? 'fresh' : 'stale';
  } catch {
    return 'stale';
  }
}

export function staleWireframes(root) {
  return wireframeSources(root)
    .filter(source => svgState(root, source) === 'stale')
    .map(source => `${source.replace(/\.txt$/, '.svg')}: stale generated SVG (missing or out of date); run npm run wireframes`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.join(import.meta.dirname, '..', '..');
  const sources = wireframeSources(root);
  for (const source of sources)
    writeFileSync(
      path.join(root, source.replace(/\.txt$/, '.svg')),
      renderWireframe(readFileSync(path.join(root, source), 'utf8')),
    );
  console.log(`rendered ${sources.length} wireframes`);
}
