import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { buildCatalog } from '../../ui/packages/app/src/lib/control/catalog.ts';
import { dedicatedUses, isDedicatedSource, operationMap, ratchet, sdkCalls } from './operations.ts';

const spec = {
  info: { version: '1.0.0' },
  paths: {
    '/api/v1/system.list': {
      post: { operationId: 'systemList', summary: 'system.list', tags: ['system'], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } } },
    },
    '/api/v1/system.power.wake': {
      post: {
        operationId: 'systemPowerWake',
        summary: 'system.power.wake',
        tags: ['system.power'],
        parameters: [{ in: 'query', name: 'dryRun' }],
        requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
      },
    },
    '/api/v1/files/{id}': {
      get: { operationId: 'filesGet', parameters: [{ in: 'path', name: 'id' }] },
    },
  },
};

it('reads named sdk imports and skips commented ones', () => {
  const text = [
    "// import { configGet } from '$lib/client/sdk.gen';",
    "import { systemList, systemHealth as health } from '$lib/client/sdk.gen';",
  ].join('\n');
  assert.deepEqual(sdkCalls(text), ['systemList', 'systemHealth']);
});

it('counts only screens outside the universal surface', () => {
  assert.equal(isDedicatedSource('routes/systems/+page.svelte'), true);
  assert.equal(isDedicatedSource('lib/control/entities.ts'), false);
  assert.equal(isDedicatedSource('routes/control/[verb]/+page.svelte'), false);
  assert.equal(isDedicatedSource('routes/systems/page.test.ts'), false);
});

it('maps every operation to the universal surface or a dedicated screen', () => {
  const catalog = buildCatalog(spec);
  const ids = new Set(['systemList', 'systemPowerWake', 'filesGet']);
  const uses = dedicatedUses(
    [{ path: 'routes/systems/+page.svelte', text: "import { systemList } from '$lib/client/sdk.gen';" }],
    ids,
  );
  const result = operationMap(catalog, uses, true);
  assert.equal(result.operations, 3);
  assert.equal(result.reachable, 2);
  assert.equal(result.dedicated, 1);
  assert.deepEqual(result.unreachable, [
    { operationId: 'filesGet', reason: 'parameters outside the request body: path:id' },
  ]);
  assert.deepEqual(result.map['systemList']?.dedicated, ['routes/systems/+page.svelte']);
  assert.equal(result.map['systemPowerWake']?.universal, '/control/system.power.wake');
});

it('fails an sdk import that names no operation', () => {
  assert.throws(
    () => dedicatedUses([{ path: 'routes/x/+page.svelte', text: "import { gone } from '$lib/client/sdk.gen';" }], new Set()),
    /gone is not an operation/,
  );
});

it('reports a dedicated screen that disappears and one that is new', () => {
  const catalog = buildCatalog(spec);
  const result = operationMap(catalog, new Map([['systemPowerWake', ['routes/power/+page.svelte']]]), true);
  assert.deepEqual(ratchet({ dedicated: ['systemList'] }, result), {
    lost: ['systemList'],
    gained: ['systemPowerWake'],
  });
});
