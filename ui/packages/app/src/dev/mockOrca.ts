import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { operator, orcaHandlers, type Session } from '../../e2e/journeys/fixtures.ts';

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : undefined);
      } catch (error) {
        reject(error instanceof Error ? error : new Error('malformed body'));
      }
    });
    req.on('error', reject);
  });
}

function send(res: ServerResponse, status: number, json: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(json));
}

export function mockOrca(): Plugin {
  const session: Session = { user: operator };
  const handlers = orcaHandlers(session, () => new Date());
  return {
    name: 'peacock-mock-orca',
    configureServer(server) {
      server.middlewares.use('/api', (req, res) => {
        const path = new URL(req.originalUrl ?? req.url ?? '/', 'http://dev').pathname;
        const handler = handlers[path];
        if (!handler) {
          send(res, 404, { code: 'not_found', error: `no journey mock for ${path}` });
          return;
        }
        readBody(req)
          .then(body => {
            const { status = 200, json } = handler(body);
            send(res, status, json);
          })
          .catch(() => {
            send(res, 400, { code: 'malformed_body', error: 'the request body is not JSON' });
          });
      });
    },
  };
}
