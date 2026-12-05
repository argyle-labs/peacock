import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderBoards, withBoardPage } from './boards.mjs';

// Chrome's local network access checks and the DNS backstop each refuse
// loopback on their own; lifting both proves the context's WebSocket block
// holds by itself (the last --host-resolver-rules wins).
const guardsOff = [
  '--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults',
  '--host-resolver-rules=MAP unused.invalid ~NOTFOUND',
];
const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/boards');

it('closes a board WebSocket before it reaches the network', async () => {
  let upgrades = 0;
  const server = createServer().on('upgrade', (_, socket) => {
    upgrades += 1;
    socket.destroy();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const ws = `ws://127.0.0.1:${server.address().port}/`;
    const result = await withBoardPage(fixtures, async (page, urlOf) => {
      await page.goto(`${urlOf('Probe.dc.html')}?ws=${encodeURIComponent(ws)}`);
      await page.waitForFunction(() => document.getElementById('result').textContent !== 'pending');
      return page.locator('#result').textContent();
    }, { launchArgs: guardsOff });
    assert.equal(result, 'closed');
    assert.equal(upgrades, 0);
  } finally {
    server.close();
  }
});

it('fails fast when a board requests a script the render refuses', async () => {
  const started = Date.now();
  await assert.rejects(
    renderBoards(fixtures, [{ board: 'Refused.dc.html', anchor: 'refused', target: path.join(fixtures, 'unused.png') }]),
    /refuses: https:\/\/cdn\.example\.invalid\/react\.js/,
  );
  assert.ok(Date.now() - started < 10_000);
});
