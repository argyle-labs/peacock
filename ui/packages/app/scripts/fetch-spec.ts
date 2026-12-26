import { copyFileSync, writeFileSync } from 'node:fs';

const SPEC_URL =
  process.env['ORCA_SPEC_URL'] ?? 'https://gitea.scottkey.me/argyle-labs/orca/raw/branch/main/openapi.json';
const SPEC_FILE = process.env['ORCA_SPEC_FILE'];

if (SPEC_FILE) {
  copyFileSync(SPEC_FILE, 'openapi.json');
} else {
  const response = await fetch(SPEC_URL);
  if (!response.ok) throw new Error(`GET ${SPEC_URL}: ${response.status} ${response.statusText}`);
  writeFileSync('openapi.json', await response.text());
}
