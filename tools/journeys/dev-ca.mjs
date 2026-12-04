import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { optionValue } from './captures.mjs';
import { repoRoot } from './registry.mjs';

export const caDir = join(repoRoot, '.journeys-ca');

// 10.0.2.2 is the host as seen from the Android emulator.
const names = ['DNS:localhost', 'IP:127.0.0.1', 'IP:::1', 'IP:10.0.2.2'];

const openssl = (...args) => execFileSync('openssl', args, { cwd: caDir, stdio: 'pipe' });

// Creates a local root CA once and a server certificate signed by it; the CA
// is what the simulator and emulator are told to trust.
export function ensureDevCa() {
  const files = {
    ca: join(caDir, 'ca.pem'),
    key: join(caDir, 'server-key.pem'),
    cert: join(caDir, 'server.pem'),
  };
  if (Object.values(files).every(file => existsSync(file))) return files;
  mkdirSync(caDir, { recursive: true });
  openssl(
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '825',
    '-subj',
    '/CN=peacock journeys dev CA',
    '-addext',
    'basicConstraints=critical,CA:TRUE',
    '-addext',
    'keyUsage=critical,keyCertSign,cRLSign',
    '-keyout',
    'ca-key.pem',
    '-out',
    'ca.pem',
  );
  openssl(
    'req',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-subj',
    '/CN=localhost',
    '-keyout',
    'server-key.pem',
    '-out',
    'server.csr',
  );
  writeFileSync(
    join(caDir, 'server.ext'),
    `basicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${names.join(',')}\n`,
  );
  openssl(
    'x509',
    '-req',
    '-in',
    'server.csr',
    '-CA',
    'ca.pem',
    '-CAkey',
    'ca-key.pem',
    '-CAcreateserial',
    '-days',
    '825',
    '-extfile',
    'server.ext',
    '-out',
    'server.pem',
  );
  return files;
}

// Hands a native repo the CA certificate only; the CA key never leaves .journeys-ca.
export function exportCa(out, files = ensureDevCa()) {
  mkdirSync(dirname(out), { recursive: true });
  copyFileSync(files.ca, out);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const out = optionValue(args, 'out');
  if (!out) {
    console.error('usage: journeys:ca --out <path>');
    process.exit(2);
  }
  console.log(exportCa(resolve(process.env.INIT_CWD ?? process.cwd(), out)));
}
