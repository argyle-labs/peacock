import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CANVAS } from './compare.mjs';

const roleByClass = [
  [/EditText|TextField|SecureTextField|SearchField/i, 'textbox'],
  [/Button/i, 'button'],
  [/Link/i, 'link'],
  [/Switch|Toggle/i, 'switch'],
  [/CheckBox/i, 'checkbox'],
  [/Spinner|PopUpButton|Picker/i, 'combobox'],
  [/Image/i, 'img'],
  [/Header|Heading|NavigationBar/i, 'heading'],
];

const boundsOf = attributes => {
  const match = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(attributes?.bounds ?? '');
  return match && match.slice(1).map(Number);
};

const textOf = attributes =>
  (attributes?.accessibilityText || attributes?.text || attributes?.hintText || '')
    .replace(/\s+/g, ' ')
    .trim();

const roleOf = node => {
  const attributes = node.attributes ?? {};
  if (attributes.role) return attributes.role;
  const kind = `${attributes.class ?? ''} ${attributes.elementType ?? ''}`;
  const known = roleByClass.find(([pattern]) => pattern.test(kind));
  if (known) return known[1];
  return node.clickable === true || attributes.clickable === 'true' ? 'button' : 'text';
};

const descendantsText = node =>
  (node.children ?? [])
    .flatMap(child => [textOf(child.attributes), descendantsText(child)])
    .filter(Boolean)
    .join(' ');

const widestOf = node =>
  Math.max(boundsOf(node.attributes)?.[2] ?? 0, ...(node.children ?? []).map(widestOf));

// Converts a Maestro `hierarchy` dump (iOS or Android) into the journeys
// structure contract: visible text and actions in tree order, in canvas points.
// An action with no label of its own takes its children's text, and those
// children are not emitted again.
export function toStructure(root, deviceWidth = widestOf(root)) {
  const scale = CANVAS.width / (deviceWidth || CANVAS.width);
  const out = [];
  const visit = node => {
    const bounds = boundsOf(node.attributes);
    const visible = !bounds || (bounds[2] > bounds[0] && bounds[3] > bounds[1]);
    const role = roleOf(node);
    const own = textOf(node.attributes);
    const absorbs = !own && role !== 'text';
    const text = own || (absorbs ? descendantsText(node) : '');
    if (visible && text) {
      const [x1, y1, x2, y2] = bounds ?? [0, 0, 0, 0];
      out.push({
        role,
        text,
        x: Math.round(x1 * scale),
        y: Math.round(y1 * scale),
        width: Math.round((x2 - x1) * scale),
        height: Math.round((y2 - y1) * scale),
      });
    }
    if (visible && !(absorbs && text)) for (const child of node.children ?? []) visit(child);
  };
  visit(root);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf('--out');
  const input = args.find(
    (arg, index) => !arg.startsWith('--') && (outAt < 0 || index !== outAt + 1),
  );
  if (!input || outAt < 0 || !args[outAt + 1]) {
    console.error('usage: journeys:hierarchy <maestro-hierarchy.json> --out <step>.json');
    process.exit(2);
  }
  const from = resolve(process.env.INIT_CWD ?? process.cwd(), input);
  const to = resolve(process.env.INIT_CWD ?? process.cwd(), args[outAt + 1]);
  writeFileSync(to, JSON.stringify(toStructure(JSON.parse(readFileSync(from, 'utf8'))), null, 2));
}
