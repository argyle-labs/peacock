// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { journeysMiddleware } from './journeys';

function site() {
  const root = mkdtempSync(path.join(tmpdir(), 'journeys-'));
  mkdirSync(path.join(root, 'stories'));
  writeFileSync(path.join(root, 'index.html'), '<h1>journeys</h1>');
  writeFileSync(path.join(root, 'style.css'), 'body{}');
  return root;
}

async function serve(root: string, originalUrl: string) {
  const sent: { status?: number; headers?: Record<string, string>; body?: unknown; next: boolean } =
    { next: false };
  const res = {
    writeHead(status: number, headers: Record<string, string>) {
      Object.assign(sent, { status, headers });
      return this;
    },
    end(body?: unknown) {
      sent.body = body;
      return this;
    },
  } as unknown as ServerResponse;
  const url = originalUrl.replace(/^\/journeys/, '').replace(/^(?=\?|$)/, '/');
  await journeysMiddleware(root)(
    Object.assign(Object.create(null) as IncomingMessage, { url, originalUrl }),
    res,
    () => {
      sent.next = true;
    },
  );
  return sent;
}

describe('journeys dev middleware', () => {
  it('serves the index and assets with nosniff', async () => {
    const root = site();
    const index = await serve(root, '/journeys/');
    expect(index.status).toBe(200);
    expect(index.headers).toMatchObject({
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
    });
    expect(String(index.body)).toBe('<h1>journeys</h1>');
    expect((await serve(root, '/journeys/style.css')).headers?.['content-type']).toBe(
      'text/css; charset=utf-8',
    );
  });

  it('redirects the bare prefix to its directory, keeping the query', async () => {
    const root = site();
    expect(await serve(root, '/journeys')).toMatchObject({
      status: 308,
      headers: { location: '/journeys/' },
    });
    expect(await serve(root, '/journeys?story=sign-in')).toMatchObject({
      status: 308,
      headers: { location: '/journeys/?story=sign-in' },
    });
  });

  it('answers 400 to a malformed escape instead of throwing', async () => {
    const sent = await serve(site(), '/journeys/%E0%A4%A');
    expect(sent.status).toBe(400);
    expect(sent.next).toBe(false);
  });

  it('passes traversal and unknown files on to the next handler', async () => {
    const root = site();
    for (const url of [
      '/journeys/%2e%2e/%2e%2e/etc/passwd',
      '/journeys/missing.html',
      '/journeys/stories',
    ])
      expect((await serve(root, url)).next, url).toBe(true);
  });
});
