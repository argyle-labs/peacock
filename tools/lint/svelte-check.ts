import { spawnSync } from 'node:child_process';
import { relative, resolve } from 'node:path';

const toolsDir = resolve(import.meta.dirname, '..');
const generated = [resolve('src/lib/client')];

const excluded = (file: string): boolean => {
  const abs = resolve(file);
  return [toolsDir, ...generated].some(dir => !relative(dir, abs).startsWith('..'));
};

const run = spawnSync(
  'svelte-check',
  ['--tsconfig', './tsconfig.json', '--output', 'machine', ...process.argv.slice(2)],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' },
);
if (run.error) throw run.error;

const diagnostic = /^\d+ (ERROR|WARNING) "([^"]+)" (\d+:\d+) (.*)$/;
const diagnostics = run.stdout
  .split('\n')
  .map(line => diagnostic.exec(line))
  .filter(match => match !== null);
const findings = diagnostics.filter(([, , file = '']) => !excluded(file));

const completed = /^\d+ COMPLETED \d+ FILES (\d+) ERRORS (\d+) WARNINGS/m.exec(run.stdout);
if (!completed) {
  console.error(run.stdout);
  console.error('svelte-check did not complete');
  process.exit(1);
}
const reported = Number(completed[1]) + Number(completed[2]);
if (reported > diagnostics.length) {
  console.error(run.stdout);
  console.error(
    `svelte-check reported ${String(reported)} diagnostics but printed ${String(diagnostics.length)}`,
  );
  process.exit(1);
}

for (const [, level = '', file = '', at = '', message = ''] of findings) {
  console.log(`${level} ${file}:${at} ${message}`);
}
console.log(
  `svelte-check: ${String(findings.length)} finding(s) outside generated code and tools/`,
);
process.exit(findings.length === 0 ? 0 : 1);
