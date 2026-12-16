import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const READ_VERBS = ['list', 'detail', 'health', 'status', 'tree', 'stat'];
const SESSION_PATHS = ['/api/auth/web/signin', '/api/auth/web/signout'];

const app = resolve(import.meta.dirname, '../../ui/packages/app');
const specPath = resolve(app, 'openapi.json');
const outPath = resolve(app, 'src/lib/privacy/allowlist.gen.ts');

/** @param {string} method @param {string} path */
function isRead(method, path) {
  if (method === 'get') return true;
  if (SESSION_PATHS.includes(path)) return true;
  if (!path.startsWith('/api/v1/')) return false;
  return READ_VERBS.includes(path.split('.').at(-1) ?? '');
}

/** @param {{ paths: Record<string, Record<string, unknown>> }} spec */
export function readOperations(spec) {
  return Object.entries(spec.paths)
    .flatMap(([path, item]) =>
      Object.keys(item)
        .filter(method => isRead(method, path))
        .map(method => `${method.toUpperCase()} ${path}`),
    )
    .sort();
}

/** @param {string[]} operations */
export function render(operations) {
  const lines = operations.map(op => `  '${op}',`).join('\n');
  return `export const READ_OPERATIONS: ReadonlySet<string> = new Set([\n${lines}\n]);\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  /** @type {unknown} */
  const parsed = JSON.parse(readFileSync(specPath, 'utf8'));
  const source = render(
    readOperations(/** @type {Parameters<typeof readOperations>[0]} */ (parsed)),
  );
  if (process.argv.includes('--check')) {
    if (readFileSync(outPath, 'utf8') !== source) {
      console.error('privacy allow-list is stale: run `npm run gen:privacy`');
      process.exit(1);
    }
  } else {
    writeFileSync(outPath, source);
  }
}
