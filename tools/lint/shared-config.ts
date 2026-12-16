import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ORCA_COMMIT = '5745e0b24268685c09b889a7732f203d4a4b1d04';
const FILES: Record<string, string> = {
  'package.json': '125dfe808c14333ac0d35b7d8b00a233fceb393618bdbbeb49f01c2d3e11ccd0',
  'index.js': '51ea8e39f5dba6f32615ed0756426080003a0569456080e2f4d2279e6b805f0b',
  'index.d.ts': '4f82c32eea1b77cac3df45ff6d5aabf4c1d17a6dea20f6bd9b9ffb2f7e6f5309',
  'tsconfig.json': '959b61be68bfbf17d44f8b84016111a47cc7276da6ef4af568cbcd233d33e658',
};
const required = process.argv.includes('--required');
const target = resolve(import.meta.dirname, '../../ui/node_modules/@argyle-labs/eslint-config');
const installed = Object.keys(FILES).every(file => existsSync(join(target, file)));
if (required && installed) process.exit(0);
const gitea = process.env['GITEA_URL']?.replace(/\/+$/, '');
if (!gitea) {
  const message =
    'GITEA_URL is not set, so @argyle-labs/eslint-config was not fetched. ' +
    'Set GITEA_URL to the Gitea base URL hosting argyle-labs/orca and re-run `npm install`.';
  if (required) {
    console.error(`lint: ${message}`);
    process.exit(1);
  }
  console.warn(`warning: ${message} Everything except \`npm run lint\` works without it.`);
  process.exit(0);
}
const source = `${gitea}/argyle-labs/orca/raw/commit/${ORCA_COMMIT}/projects/eslint-config`;

const verified = new Map<string, string>();
for (const [file, sha256] of Object.entries(FILES)) {
  const response = await fetch(`${source}/${file}`);
  if (!response.ok) throw new Error(`${source}/${file}: HTTP ${String(response.status)}`);
  const body = await response.text();
  const actual = createHash('sha256').update(body).digest('hex');
  if (actual !== sha256) throw new Error(`${file}: sha256 ${actual}, expected ${sha256}`);
  verified.set(file, body);
}

mkdirSync(dirname(target), { recursive: true });
const staging = mkdtempSync(join(dirname(target), '.eslint-config-'));
try {
  for (const [file, body] of verified) writeFileSync(join(staging, file), body);
  rmSync(target, { recursive: true, force: true });
  renameSync(staging, target);
} catch (error) {
  rmSync(staging, { recursive: true, force: true });
  throw error;
}
console.log(`@argyle-labs/eslint-config from orca ${ORCA_COMMIT.slice(0, 12)}`);
