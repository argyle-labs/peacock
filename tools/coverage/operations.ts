import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCatalog, type Catalog } from '../../ui/packages/app/src/lib/control/catalog.ts';

export interface SourceFile {
  path: string;
  text: string;
}

export interface OperationEntry {
  verb: string;
  universal: string;
  dedicated: string[];
}

export interface OperationMap {
  spec: string;
  operations: number;
  reachable: number;
  dedicated: number;
  dedicatedPercent: number;
  unreachable: { operationId: string; reason: string }[];
  map: Record<string, OperationEntry>;
}

export interface Baseline {
  dedicated: string[];
}

const repoRoot = join(import.meta.dirname, '..', '..');
const appDir = join(repoRoot, 'ui', 'packages', 'app');
const srcDir = join(appDir, 'src');
const specFile = join(appDir, 'openapi.json');
const universalRoute = join(srcDir, 'routes', 'control', '[verb]', '+page.svelte');
const mapFile = join(repoRoot, 'journeys', 'operations.json');
const baselineFile = join(import.meta.dirname, 'baseline.json');

const universalDirs = ['lib/client/', 'lib/control/', 'lib/screens/control/', 'routes/control/'];
const sdkImport = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]\$lib\/client\/sdk\.gen['"]/g;

export function isDedicatedSource(path: string): boolean {
  const posix = path.split(sep).join('/');
  if (!/\.(ts|svelte)$/.test(posix)) return false;
  if (/\.(test|spec)\.ts$/.test(posix) || posix.endsWith('.stories.svelte')) return false;
  return !universalDirs.some(dir => posix.startsWith(dir));
}

export function sdkCalls(text: string): string[] {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const names: string[] = [];
  for (const match of code.matchAll(sdkImport)) {
    for (const part of (match[1] ?? '').split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]?.trim();
      if (name) names.push(name);
    }
  }
  return names;
}

export function dedicatedUses(files: SourceFile[], operationIds: Set<string>): Map<string, string[]> {
  const uses = new Map<string, string[]>();
  for (const file of files) {
    if (!isDedicatedSource(file.path)) continue;
    for (const name of sdkCalls(file.text)) {
      if (!operationIds.has(name)) throw new Error(`${file.path}: ${name} is not an operation in the spec`);
      uses.set(name, [...(uses.get(name) ?? []), file.path].sort());
    }
  }
  return uses;
}

export function operationMap(
  catalog: Catalog,
  uses: Map<string, string[]>,
  universal: boolean,
): OperationMap {
  const map: Record<string, OperationEntry> = {};
  for (const verb of catalog.verbs) {
    map[verb.operationId] = {
      verb: verb.name,
      universal: universal ? `/control/${verb.name}` : '',
      dedicated: uses.get(verb.operationId) ?? [],
    };
  }
  for (const miss of catalog.unreachable) {
    map[miss.operationId] = { verb: miss.operationId, universal: '', dedicated: uses.get(miss.operationId) ?? [] };
  }
  const entries = Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  const operations = entries.length;
  const reachable = entries.filter(([, e]) => e.universal !== '' || e.dedicated.length > 0).length;
  const dedicated = entries.filter(([, e]) => e.dedicated.length > 0).length;
  return {
    spec: catalog.version,
    operations,
    reachable,
    dedicated,
    dedicatedPercent: operations ? Math.round((dedicated / operations) * 1000) / 10 : 0,
    unreachable: catalog.unreachable
      .filter(u => (map[u.operationId]?.dedicated.length ?? 0) === 0)
      .map(u => ({ operationId: u.operationId, reason: u.reason })),
    map: Object.fromEntries(entries),
  };
}

export function dedicatedIds(result: OperationMap): string[] {
  return Object.entries(result.map)
    .filter(([, e]) => e.dedicated.length > 0)
    .map(([id]) => id)
    .sort();
}

export function ratchet(baseline: Baseline, result: OperationMap): { lost: string[]; gained: string[] } {
  const now = new Set(dedicatedIds(result));
  const was = new Set(baseline.dedicated);
  return {
    lost: baseline.dedicated.filter(id => id in result.map && !now.has(id)),
    gained: [...now].filter(id => !was.has(id)),
  };
}

function sources(dir: string): SourceFile[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const full = join(entry.parentPath, entry.name);
      return { path: relative(srcDir, full), text: readFileSync(full, 'utf8') };
    });
}

export function measure(): OperationMap {
  const catalog = buildCatalog(JSON.parse(readFileSync(specFile, 'utf8')));
  const ids = new Set([...catalog.verbs, ...catalog.unreachable].map(v => v.operationId));
  return operationMap(catalog, dedicatedUses(sources(srcDir), ids), existsSync(universalRoute));
}

const serialize = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function main(args: string[]): number {
  const result = measure();
  const write = args.includes('--write');
  const baseline = JSON.parse(readFileSync(baselineFile, 'utf8')) as Baseline;
  const { lost, gained } = ratchet(baseline, result);
  console.log(
    `operations: ${String(result.operations)} total, ${String(result.reachable)} reachable from the UI, ` +
      `${String(result.dedicated)} with a dedicated screen (${String(result.dedicatedPercent)}%)`,
  );
  let failed = false;
  for (const miss of result.unreachable) {
    console.log(`operations: ${miss.operationId} is unreachable from the UI: ${miss.reason}`);
    failed = true;
  }
  for (const id of lost) {
    console.log(`operations: ${id} lost its dedicated screen; the dedicated count only goes up`);
    failed = true;
  }
  if (failed) return 1;
  if (write) {
    writeFileSync(mapFile, serialize(result));
    writeFileSync(baselineFile, serialize({ dedicated: dedicatedIds(result) }));
    console.log(`operations: wrote ${relative(repoRoot, mapFile)} and ${relative(repoRoot, baselineFile)}`);
    return 0;
  }
  const stale = !existsSync(mapFile) || readFileSync(mapFile, 'utf8') !== serialize(result);
  if (gained.length > 0) console.log(`operations: new dedicated screens for ${gained.join(', ')}`);
  if (stale || gained.length > 0) {
    console.log('operations: record the map and raise the baseline with `npm run coverage:operations -- --write`');
    return 1;
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main(process.argv.slice(2)));
}
