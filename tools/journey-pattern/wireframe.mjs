import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FONT_SIZE = 14;
const CHAR_WIDTH = 8.4;
const LINE_HEIGHT = 18;
const PAD = 12;

const escape = text => text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// A frame's text, line for line, as monospace SVG text. The output depends on
// the text alone, so re-rendering an unchanged frame gives the same bytes.
export function renderWireframe(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
  const columns = Math.max(1, ...lines.map(line => [...line].length));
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

// Sources whose SVG is missing or differs from a fresh render.
export function staleWireframes(root) {
  return wireframeSources(root).flatMap(source => {
    const svg = source.replace(/\.txt$/, '.svg');
    const expected = renderWireframe(readFileSync(path.join(root, source), 'utf8'));
    let actual;
    try {
      actual = readFileSync(path.join(root, svg), 'utf8');
    } catch {
      return [`${svg} is missing; run npm run wireframes`];
    }
    return actual === expected ? [] : [`${svg} is stale against ${path.basename(source)}; run npm run wireframes`];
  });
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
