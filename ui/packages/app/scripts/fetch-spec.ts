import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SPEC_REF = process.env['ORCA_SPEC_REF'] ?? 'feat/core-complete';
const SPEC_URL =
  process.env['ORCA_SPEC_URL'] ??
  `https://gitea.scottkey.me/argyle-labs/orca/raw/branch/${SPEC_REF}/openapi.json`;
const LOCAL_SPEC_FILE = path.resolve(import.meta.dirname, '../../../../../orca/openapi.json');
const SPEC_FILE =
  process.env['ORCA_SPEC_FILE'] ??
  (process.env['CI'] || !existsSync(LOCAL_SPEC_FILE) ? undefined : LOCAL_SPEC_FILE);

if (SPEC_FILE) {
  copyFileSync(SPEC_FILE, 'openapi.json');
} else {
  const response = await fetch(SPEC_URL);
  if (!response.ok) throw new Error(`GET ${SPEC_URL}: ${response.status} ${response.statusText}`);
  writeFileSync('openapi.json', await response.text());
}
