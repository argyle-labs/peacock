import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { optionValue } from './captures.mjs';
import { CANVAS, MASK } from './compare.mjs';

const roleByClass = [
  [/EditText|TextField|SearchField/i, 'textbox'],
  [/Switch|Toggle/i, 'switch'],
  [/CheckBox/i, 'checkbox'],
  [/Button/i, 'button'],
  [/Spinner|Picker/i, 'combobox'],
  [/Image/i, 'img'],
];

const boundsOf = attributes => {
  const match = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(attributes?.bounds ?? '');
  return match ? match.slice(1).map(Number) : undefined;
};
const hasArea = bounds => bounds && bounds[2] > bounds[0] && bounds[3] > bounds[1];
const clean = text => (text ?? '').replace(/\s+/g, ' ').trim();

// Android carries the widget `class` and `clickable`; Maestro's iOS dump has
// neither, so an iOS field is known only by its placeholder (`hintText`) and
// everything else is text.
const roleOf = ({ attributes = {}, clickable }) => {
  const known = roleByClass.find(([pattern]) => pattern.test(attributes.class ?? ''));
  if (known) return known[1];
  if (!attributes.class && attributes.hintText) return 'textbox';
  return clickable === true || attributes.clickable === 'true' ? 'button' : 'text';
};

// A field's label is its placeholder or accessibility label, never what was
// typed into it.
const labelOf = (attributes = {}, role) =>
  clean(
    role === 'textbox'
      ? attributes.hintText || attributes.accessibilityText
      : attributes.accessibilityText || attributes.text || attributes.hintText,
  );

const labelled = node =>
  (node.children ?? []).flatMap(child => {
    const label = labelOf(child.attributes, roleOf(child));
    return [...(label ? [{ node: child, label }] : []), ...labelled(child)];
  });

// The device width in points or pixels: the widest node at the shallowest
// depth that has bounds with area. That is the root when it has them, or its
// windows: Maestro's iOS root is zero-sized and its Android root and window
// wrappers carry no bounds.
const windowWidth = root => {
  for (let level = [root]; level.length; level = level.flatMap(node => node.children ?? [])) {
    const widths = level.map(node => boundsOf(node.attributes)).filter(hasArea);
    if (widths.length) return Math.max(...widths.map(bounds => bounds[2]));
  }
  return CANVAS.width;
};

const isKeyboard = ({ attributes = {} }) =>
  attributes['resource-id'] === 'inputView' || /inputmethod/i.test(attributes['resource-id'] ?? '');
const isSystemUi = ({ attributes = {} }) =>
  (attributes['resource-id'] ?? '').startsWith('com.android.systemui');
const SCROLL_BAR = /^(vertical|horizontal) scroll bar, \d+ pages?$/i;

const keyboardTop = root => {
  const tops = [];
  const find = node => {
    if (isKeyboard(node)) tops.push(boundsOf(node.attributes)?.[1] ?? Infinity);
    (node.children ?? []).forEach(find);
  };
  find(root);
  return Math.min(Infinity, ...tops);
};

// Converts a Maestro `hierarchy` dump (iOS or Android) into the journeys
// structure contract: visible text and actions in reading order (top to
// bottom, then left to right), in canvas points. Dropped: the application and
// window nodes, the status bar, the on-screen keyboard and iOS scroll bars.
// An action with exactly one text inside takes it as its label; a clickable
// row with several emits each as its own item. An iOS group whose label is
// its children's labels joined by ", " is emitted as those children.
export function toStructure(root) {
  const scale = CANVAS.width / windowWidth(root);
  const keyboard = keyboardTop(root);
  const items = [];
  const emit = (role, text, bounds) => items.push({ role, text, bounds });
  const visit = (node, depth, ancestors, skip) => {
    if (skip.has(node) || isSystemUi(node) || isKeyboard(node)) return;
    const bounds = boundsOf(node.attributes);
    if (bounds && bounds[1] >= keyboard) return;
    const next = (extra = [], skipped = skip) =>
      (node.children ?? []).forEach(child =>
        visit(child, depth + 1, [...ancestors, ...extra], skipped),
      );
    if (depth <= 1 || !hasArea(bounds)) return next();
    const role = roleOf(node);
    const own = labelOf(node.attributes, role);
    const inside = labelled(node);
    if (role === 'textbox') {
      const [first] = inside;
      emit(role, own || first?.label || clean(node.attributes.text), bounds);
      return next([], own || !first ? skip : new Set([...skip, first.node]));
    }
    if (role !== 'text' && !own && inside.length === 1) return emit(role, inside[0].label, bounds);
    const grouped = inside.length > 1 && own === inside.map(item => item.label).join(', ');
    if (own && !grouped && !ancestors.includes(own)) emit(role, own, bounds);
    next(own ? [own] : []);
  };
  visit(root, 0, [], new Set());
  return items
    .filter(({ text, bounds }) => text && !SCROLL_BAR.test(text) && bounds[3] * scale > MASK.top)
    .sort((a, b) => a.bounds[1] - b.bounds[1] || a.bounds[0] - b.bounds[0])
    .map(({ role, text, bounds: [x1, y1, x2, y2] }) => ({
      role,
      text,
      x: Math.round(x1 * scale),
      y: Math.round(y1 * scale),
      width: Math.round((x2 - x1) * scale),
      height: Math.round((y2 - y1) * scale),
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const out = optionValue(args, 'out');
  const input = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--out');
  if (!input || !out) {
    console.error('usage: journeys:hierarchy <maestro-hierarchy.json> --out <step>.json');
    process.exit(2);
  }
  const from = resolve(process.env.INIT_CWD ?? process.cwd(), input);
  const to = resolve(process.env.INIT_CWD ?? process.cwd(), out);
  writeFileSync(to, JSON.stringify(toStructure(JSON.parse(readFileSync(from, 'utf8'))), null, 2));
}
