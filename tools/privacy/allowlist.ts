import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const READ_VERBS = ['list', 'detail', 'health', 'status', 'tree', 'stat'];
const SESSION_PATHS = ['/api/auth/web/signin', '/api/auth/web/signout'];
const UNSPECIFIED_READS = ['GET /api/health'];

interface Spec {
  paths: Record<string, Record<string, unknown>>;
}

const app = resolve(import.meta.dirname, '../../ui/packages/app');
const specPath = resolve(app, 'openapi.json');
const outPath = resolve(app, 'src/lib/privacy/allowlist.gen.ts');

function isRead(method: string, path: string): boolean {
  if (method === 'get') return true;
  if (method !== 'post') return false;
  if (SESSION_PATHS.includes(path)) return true;
  if (!path.startsWith('/api/v1/')) return false;
  return READ_VERBS.includes(path.split('.').at(-1) ?? '');
}

export function readOperations(spec: Spec): string[] {
  const specified = Object.entries(spec.paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter(method => isRead(method, path))
      .map(method => `${method.toUpperCase()} ${path}`),
  );
  return [...new Set([...specified, ...UNSPECIFIED_READS])].sort();
}

export function render(operations: string[]): string {
  const lines = operations.map(op => `  '${op}',`).join('\n');
  return `export const READ_OPERATIONS: ReadonlySet<string> = new Set([\n${lines}\n]);\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const spec = JSON.parse(readFileSync(specPath, 'utf8')) as Spec;
  const source = render(readOperations(spec));
  if (process.argv.includes('--check')) {
    if (readFileSync(outPath, 'utf8') !== source) {
      console.error('privacy allow-list is stale: run `npm run gen:privacy`');
      process.exit(1);
    }
  } else {
    writeFileSync(outPath, source);
  }
}
