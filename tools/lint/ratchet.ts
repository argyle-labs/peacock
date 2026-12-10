import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

interface EslintResult {
  messages: { ruleId: string | null }[];
}

type Counts = Record<string, number>;

const toolsDir = resolve(import.meta.dirname, '..');
const baselineFile = join(import.meta.dirname, 'ratchet-baseline.json');

function run(command: string, args: string[], okStatuses: number[]): string {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (result.error) throw result.error;
  if (result.status === null || !okStatuses.includes(result.status)) {
    throw new Error(`${command} exited with ${String(result.status ?? result.signal)}`);
  }
  return result.stdout;
}

function bump(counts: Counts, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

function measure(): Counts {
  const counts: Counts = {};
  const eslint = JSON.parse(
    run('eslint', ['--format', 'json', toolsDir], [0, 1]),
  ) as EslintResult[];
  for (const message of eslint.flatMap(file => file.messages)) {
    bump(counts, `eslint:${message.ruleId ?? 'parse-error'}`);
  }
  const tsc = run(
    'tsc',
    ['--project', join(toolsDir, 'tsconfig.json'), '--pretty', 'false'],
    [0, 2],
  );
  const located = /^(.+?)\(\d+,\d+\): error (TS\d+):/;
  for (const line of tsc.split('\n')) {
    if (line === '' || line.startsWith(' ')) continue;
    const match = located.exec(line);
    if (!match) throw new Error(`tsc reported a diagnostic without a file: ${line}`);
    const [, file = '', code = ''] = match;
    if (!relative(toolsDir, resolve(file)).startsWith('..')) bump(counts, `tsc:${code}`);
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

const current = measure();
const baseline = JSON.parse(readFileSync(baselineFile, 'utf8')) as Counts;
const keys = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].sort();
let grew = false;
let shrank = false;
const cleared: string[] = [];
for (const key of keys) {
  const was = baseline[key] ?? 0;
  const now = current[key] ?? 0;
  if (now > was) {
    grew = true;
    console.log(`ratchet: ${key} grew ${was} -> ${now}`);
  } else if (now < was) {
    shrank = true;
    if (now === 0) cleared.push(key);
    console.log(`ratchet: ${key} shrank ${was} -> ${now}`);
  }
}
if (grew) {
  console.log('ratchet: fix the new violations in tools/; the baseline only shrinks');
  process.exit(1);
}
if (shrank && process.argv.includes('--update')) {
  if (cleared.length > 0) {
    console.log(
      `ratchet: ${cleared.join(', ')} dropped to 0; confirm the rule or tool still runs before removing it from the baseline by hand`,
    );
    process.exit(1);
  }
  writeFileSync(baselineFile, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`ratchet: baseline lowered in ${baselineFile}`);
  process.exit(0);
}
if (shrank) {
  console.log('ratchet: lower the baseline with `npm run lint:ratchet -- --update`');
  process.exit(1);
}
const total = Object.values(current).reduce((sum, n) => sum + n, 0);
console.log(`ratchet: tools/ matches its baseline (${total} violations left)`);
