import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { it } from 'node:test';
import { assertSafeBase, runCli, startMcp } from './surfaces.mjs';

const node = process.execPath;
const fakeMcp = join(import.meta.dirname, 'fixtures', 'fake-mcp.mjs');
const script = code => ['-e', code];

it('parses the JSON a CLI prints', async () => {
  assert.deepEqual(await runCli(script('console.log(JSON.stringify({ a: 1 }))'), { bin: node }), {
    ok: true,
    data: { a: 1 },
  });
});

it('reports a CLI that prints no JSON', async () => {
  const outcome = await runCli(script('console.log("hello")'), { bin: node });
  assert.deepEqual(outcome, { ok: false, cause: 'cli returned no JSON: hello' });
});

it('reports an unknown subcommand as a missing verb', async () => {
  const outcome = await runCli(
    script('console.error("error: unrecognized subcommand \'me\'"); process.exit(2)'),
    { bin: node },
  );
  assert.equal(outcome.ok, false);
  assert.match(outcome.cause, /^missing verb on cli: orca -e .*unrecognized subcommand 'me'/);
});

it('reports any other CLI failure with its exit code and first line', async () => {
  const outcome = await runCli(script('console.error("boom\\nmore"); process.exit(4)'), {
    bin: node,
  });
  assert.deepEqual(outcome, { ok: false, cause: 'cli exit 4: boom' });
});

it('kills a CLI that outlives its timeout', async () => {
  const started = Date.now();
  const outcome = await runCli(script('setInterval(() => {}, 1000)'), {
    bin: node,
    timeout: 200,
    grace: 200,
  });
  assert.equal(outcome.ok, false);
  assert.match(outcome.cause, /^cli timed out after 0\.2s/);
  assert.ok(Date.now() - started < 2000);
});

it('settles after exit when a grandchild holds stdout open', async () => {
  const started = Date.now();
  const outcome = await runCli(
    script(
      'require("node:child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 3000)"], { stdio: ["ignore", "inherit", "inherit"] }); console.log("{}"); process.exit(0)',
    ),
    { bin: node, grace: 200 },
  );
  assert.deepEqual(outcome, { ok: true, data: {} });
  assert.ok(Date.now() - started < 2000, 'resolved before the grandchild exited');
});

it('reports a CLI binary that cannot start', async () => {
  const outcome = await runCli([], { bin: join(import.meta.dirname, 'no-such-orca') });
  assert.equal(outcome.ok, false);
  assert.match(outcome.cause, /^cli: spawn .*ENOENT/);
});

it('frames MCP replies split across writes and mixed with notifications', async () => {
  const mcp = await startMcp({ bin: node, args: [fakeMcp], timeout: 5000 });
  try {
    assert.ok(mcp.tools.has('system.list'));
    assert.deepEqual(await mcp.call('system.list', {}), {
      ok: true,
      data: { members: [{ id: 'a' }] },
    });
    assert.deepEqual(await mcp.call('tool.structured', {}), { ok: true, data: { total: 2 } });
    assert.deepEqual(await mcp.call('tool.broken', {}), {
      ok: false,
      cause: 'mcp tool error: no such system',
    });
    assert.deepEqual(await mcp.call('plugin.list', {}), {
      ok: false,
      cause: 'missing verb on mcp: plugin.list',
    });
  } finally {
    await mcp.close();
  }
});

it('fails pending and later MCP calls once the server exits', async () => {
  const mcp = await startMcp({ bin: node, args: [fakeMcp], timeout: 5000 });
  try {
    assert.deepEqual(await mcp.call('tool.exit', {}), {
      ok: false,
      cause: 'mcp error: mcp server exited',
    });
    assert.deepEqual(await mcp.call('system.list', {}), {
      ok: false,
      cause: 'mcp error: mcp server exited',
    });
  } finally {
    await mcp.close();
  }
});

it('throws, and leaves no child behind, when the MCP server fails to start', async () => {
  await assert.rejects(
    startMcp({ bin: node, args: [fakeMcp, '--exit-on-start'], timeout: 5000 }),
    /mcp initialize: mcp (server exited|stdin: )/,
  );
  await assert.rejects(
    startMcp({ bin: join(import.meta.dirname, 'no-such-orca'), timeout: 5000 }),
    /mcp initialize: mcp server: spawn .*ENOENT/,
  );
});

it('sends the session only over https or to this machine', () => {
  for (const base of [
    'https://orca.scottkey.me',
    'http://127.0.0.1:12000',
    'http://localhost:12000',
    'http://[::1]:12000',
  ]) {
    assert.doesNotThrow(() => assertSafeBase(base), base);
  }
  for (const base of ['http://orca.scottkey.me', 'http://10.10.10.40:12000', 'ftp://localhost']) {
    assert.throws(() => assertSafeBase(base), /refusing to send the session/, base);
  }
});
