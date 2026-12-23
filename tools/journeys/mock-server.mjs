import { readFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { ensureDevCa } from './dev-ca.mjs';
import { operator, orcaHandlers } from '../../ui/packages/app/e2e/journeys/fixtures.ts';

const port = Number(process.env.JOURNEYS_MOCK_PORT ?? 17443);
const { ca, key, cert } = ensureDevCa();
const session = { user: null };
const handlers = orcaHandlers(session, () => new Date());

const send = (res, status, json) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(json));
};

const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
  let raw = '';
  req.on('data', chunk => (raw += chunk));
  req.on('end', () => {
    const url = new URL(req.url, 'https://localhost');
    const path = url.pathname;
    const body = raw ? JSON.parse(raw) : undefined;
    if (path === '/__journeys/session') {
      session.user = body?.signedIn ? operator : null;
      send(res, 200, { user: session.user });
      return;
    }
    const handler = handlers[path];
    if (!handler) {
      send(res, 404, { error: `no journey mock for ${path}` });
      return;
    }
    const { status = 200, json } = handler(body, url.searchParams);
    send(res, status, json);
  });
});

server.listen(port, () => {
  console.log(
    `journeys mock orca on https://localhost:${port} (Android: https://10.0.2.2:${port})`,
  );
  console.log(`trust the dev CA: ${ca}`);
});
