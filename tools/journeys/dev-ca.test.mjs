import { strict as assert } from 'node:assert';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { exportCa } from './dev-ca.mjs';

it('writes only the CA certificate to the requested path', () => {
  const ca = mkdtempSync(join(tmpdir(), 'ca-'));
  const files = {
    ca: join(ca, 'ca.pem'),
    key: join(ca, 'server-key.pem'),
    cert: join(ca, 'server.pem'),
  };
  writeFileSync(files.ca, 'CERT');
  writeFileSync(files.key, 'KEY');
  const out = join(mkdtempSync(join(tmpdir(), 'native-')), 'res', 'journeys_ca.pem');
  exportCa(out, files);
  assert.equal(readFileSync(out, 'utf8'), 'CERT');
  assert.deepEqual(readdirSync(join(out, '..')), ['journeys_ca.pem']);
});
