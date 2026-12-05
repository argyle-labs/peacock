import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderBoards, withBoardPage } from './boards.mjs';
import { repoRoot } from '../story/story.mjs';

// Chrome's local network access checks and the DNS rule each refuse loopback
// on their own; lifting both leaves only the guards under test (the last
// --host-resolver-rules wins).
const guardsOff = [
  '--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults',
  '--host-resolver-rules=MAP unused.invalid ~NOTFOUND',
];
const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/boards');

async function listen(server, ...args) {
  await new Promise(resolve => server.listen(...args, resolve));
  return server;
}

async function probe(kind, target) {
  return withBoardPage(
    fixtures,
    async (page, urlOf, refused) => {
      await page.goto(`${urlOf('Probe.dc.html')}?case=${kind}&target=${encodeURIComponent(target)}`);
      await page.waitForFunction(() => document.getElementById('result').textContent !== 'pending');
      const outcome = await Promise.race([
        refused.catch(error => error.message),
        new Promise(resolve => setTimeout(resolve, 0, 'not refused')),
      ]);
      return { result: await page.locator('#result').textContent(), outcome };
    },
    { launchArgs: guardsOff },
  );
}

async function withTcpServer(use) {
  let connections = 0;
  const server = await listen(
    createNetServer(socket => {
      connections += 1;
      socket.destroy();
    }),
    0,
    '127.0.0.1',
  );
  try {
    return { ...(await use(server.address().port)), connections };
  } finally {
    server.close();
  }
}

it('closes a board WebSocket before it reaches the network', async () => {
  const { result, connections } = await withTcpServer(port => probe('ws', `ws://127.0.0.1:${port}/`));
  assert.equal(result, 'closed');
  assert.equal(connections, 0);
});

it('refuses a board fetch to an IP literal and fails the render', async () => {
  const { result, outcome, connections } = await withTcpServer(port => probe('fetch', `http://127.0.0.1:${port}/`));
  assert.equal(result, 'closed');
  assert.match(outcome, /refuses: http:\/\/127\.0\.0\.1:\d+\//);
  assert.equal(connections, 0);
});

it('sends a board preconnect to an IP literal nowhere', async () => {
  const { connections } = await withTcpServer(port => probe('preconnect', `http://127.0.0.1:${port}/`));
  assert.equal(connections, 0);
});

it('gives boards no WebRTC and sends no UDP', async () => {
  let packets = 0;
  const socket = createSocket('udp4').on('message', () => (packets += 1));
  await new Promise(resolve => socket.bind(0, '127.0.0.1', resolve));
  try {
    const { result } = await probe('webrtc', `stun:127.0.0.1:${socket.address().port}`);
    assert.equal(result, 'blocked');
    assert.equal(packets, 0);
  } finally {
    socket.close();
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

it('renders a real design board at its anchor to a PNG', async () => {
  const target = path.join(mkdtempSync(path.join(tmpdir(), 'boards-')), 'SignIn-sign-in.png');
  await renderBoards(path.join(repoRoot, 'docs/design/boards'), [{ board: 'SignIn.dc.html', anchor: 'sign-in', target }]);
  const png = readFileSync(target);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [390, 844]);
  assert.ok(png.length > 10_000);
});
