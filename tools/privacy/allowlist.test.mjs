import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { readOperations, render } from './allowlist.mjs';

const spec = {
  paths: {
    '/api/auth/web/me': { get: {} },
    '/api/auth/web/signin': { post: {} },
    '/api/auth/web/signup': { post: {} },
    '/api/v1/system.list': { post: {} },
    '/api/v1/system.update': { post: {} },
    '/api/v1/files.read': { post: {} },
    '/api/v1/files.search': { post: {} },
    '/api/v1/service.instance.audit': { post: {} },
    '/api/v1/files.tree': { post: {} },
  },
};

void it('allows only spec operations whose verb is a read', () => {
  assert.deepEqual(readOperations(spec), [
    'GET /api/auth/web/me',
    'POST /api/auth/web/signin',
    'POST /api/v1/files.tree',
    'POST /api/v1/system.list',
  ]);
});

void it('renders a typed set', () => {
  assert.equal(
    render(['GET /a']),
    "export const READ_OPERATIONS: ReadonlySet<string> = new Set([\n  'GET /a',\n]);\n",
  );
});
