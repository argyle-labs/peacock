import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
};

// Mounted at /journeys, so `req.url` is the path below it and `originalUrl`
// is the full request path.
type Request = IncomingMessage & { originalUrl?: string | undefined };

export function journeysMiddleware(root: string) {
  return async (req: Request, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://dev');
    const original = new URL(req.originalUrl ?? '/', 'http://dev');
    if (original.pathname === '/journeys') {
      res.writeHead(308, { location: `/journeys/${original.search}` }).end();
      return;
    }
    let rel: string;
    try {
      rel = decodeURIComponent(url.pathname).replace(/\/$/, '/index.html');
    } catch {
      res.writeHead(400, { 'content-type': 'text/plain' }).end('malformed path');
      return;
    }
    const file = path.resolve(root, `.${rel}`);
    const type = types[path.extname(file)];
    if (
      !file.startsWith(`${root}${path.sep}`) ||
      !type ||
      !(await stat(file).catch(() => null))?.isFile()
    ) {
      next();
      return;
    }
    res.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff' });
    res.end(await readFile(file));
  };
}

// The journey docs site (`npm run docs:site`, written to the repo's site-dist/)
// is a dev-only surface: release binaries embed only the app.
export function journeys(root: string): Plugin {
  return {
    name: 'peacock-journeys',
    configureServer(server) {
      const serve = journeysMiddleware(root);
      server.middlewares.use('/journeys', (req, res, next) => {
        serve(req, res, next).catch(next);
      });
    },
  };
}
