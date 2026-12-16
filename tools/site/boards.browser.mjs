import { strict as assert } from 'node:assert';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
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

async function probe(kind, target, options = {}) {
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
    { launchArgs: guardsOff, ...options },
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

void it('closes a board WebSocket before it reaches the network', async () => {
  const { result, connections } = await withTcpServer(port => probe('ws', `ws://127.0.0.1:${port}/`));
  assert.equal(result, 'closed');
  assert.equal(connections, 0);
});

void it('refuses a board fetch to an IP literal and fails the render', async () => {
  const { result, outcome, connections } = await withTcpServer(port => probe('fetch', `http://127.0.0.1:${port}/`));
  assert.equal(result, 'closed');
  assert.match(outcome, /refuses: http:\/\/127\.0\.0\.1:\d+\//);
  assert.equal(connections, 0);
});

async function udpPackets(kind, options) {
  let packets = 0;
  const socket = createSocket('udp4').on('message', () => (packets += 1));
  await new Promise(resolve => socket.bind(0, '127.0.0.1', resolve));
  try {
    const { result } = await probe(kind, `stun:127.0.0.1:${socket.address().port}`, options);
    return { result, packets };
  } finally {
    socket.close();
  }
}

void it('gives boards no WebRTC and sends no UDP', async () => {
  assert.deepEqual(await udpPackets('webrtc'), { result: 'blocked', packets: 0 });
});

void it('sends no WebRTC UDP from a fresh iframe', async () => {
  assert.deepEqual(await udpPackets('webrtc-iframe'), { result: 'blocked', packets: 0 });
});

void it('sends no WebRTC UDP on the launch flags alone', async () => {
  const { result, packets } = await udpPackets('webrtc', { stubWebRtc: false });
  assert.equal(result, 'created');
  assert.equal(packets, 0);
});

void it('fails fast when a board requests a script the render refuses', async () => {
  const started = Date.now();
  await assert.rejects(
    renderBoards(fixtures, [{ board: 'Refused.dc.html', anchor: 'refused', target: path.join(fixtures, 'unused.png') }]),
    /refuses: https:\/\/cdn\.example\.invalid\/react\.js/,
  );
  assert.ok(Date.now() - started < 10_000);
});

void it('renders a real design board at its anchor to a PNG', async () => {
  const target = path.join(mkdtempSync(path.join(tmpdir(), 'boards-')), 'SignIn-sign-up.png');
  await renderBoards(path.join(repoRoot, 'docs/design/boards'), [{ board: 'SignIn.dc.html', anchor: 'sign-up', target }]);
  const png = readFileSync(target);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [390, 844]);
  assert.ok(png.length > 10_000);
});

void it('renders the frame after adjacent empty anchors, from any of them', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'boards-'));
  const shots = ['first', 'second'].map(anchor => ({ board: 'Anchors.dc.html', anchor, target: path.join(dir, `${anchor}.png`) }));
  await renderBoards(fixtures, shots);
  for (const { target } of shots) {
    const png = readFileSync(target);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [200, 100]);
  }
});

void it('fills every dark board to its corners and bottom edge at its preview size', async () => {
  const boardsDir = path.join(repoRoot, 'docs/design/boards');
  const dir = mkdtempSync(path.join(tmpdir(), 'boards-'));
  const shots = readdirSync(boardsDir)
    .filter(board => board.endsWith('Dark.dc.html'))
    .map(board => {
      const [, width = '', height = ''] =
        /"\$preview":\{"width":(\d+),"height":(\d+)\}/.exec(readFileSync(path.join(boardsDir, board), 'utf8')) ?? [];
      return { board, target: path.join(dir, `${board}.png`), viewport: { width: Number(width), height: Number(height) } };
    });
  assert.ok(shots.length > 0);
  await renderBoards(boardsDir, shots);
  const light = shots.flatMap(({ board, target, viewport: { width, height } }) => {
    const png = readFileSync(target);
    assert.deepEqual(
      { width: png.readUInt32BE(16), height: png.readUInt32BE(20) },
      { width, height },
      `${board}: screenshot size differs from viewport`,
    );
    assert.equal(png.readUInt8(24), 8, `${board}: PNG bit depth is not 8`);
    assert.ok([2, 6].includes(png.readUInt8(25)), `${board}: PNG colour type is not 2 or 6`);
    assert.equal(png.readUInt8(28), 0, `${board}: PNG is interlaced`);
    const channels = png.readUInt8(25) === 6 ? 4 : 3;
    const idat = [];
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
      if (png.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    const raw = inflateSync(Buffer.concat(idat));
    const stride = width * channels;
    const pixels = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y += 1)
      for (let x = 0; x < stride; x += 1) {
        const left = x < channels ? 0 : pixels.readUInt8(y * stride + x - channels);
        const up = y === 0 ? 0 : pixels.readUInt8((y - 1) * stride + x);
        const upLeft = x < channels || y === 0 ? 0 : pixels.readUInt8((y - 1) * stride + x - channels);
        const estimate = left + up - upLeft;
        const paeth =
          Math.abs(estimate - left) <= Math.abs(estimate - up) && Math.abs(estimate - left) <= Math.abs(estimate - upLeft)
            ? left
            : Math.abs(estimate - up) <= Math.abs(estimate - upLeft)
              ? up
              : upLeft;
        const predicted = [0, left, up, Math.floor((left + up) / 2), paeth][raw.readUInt8(y * (stride + 1))] ?? 0;
        pixels.writeUInt8((raw.readUInt8(y * (stride + 1) + 1 + x) + predicted) & 0xff, y * stride + x);
      }
    const edge = [0, 0.25, 0.5, 0.75].map(f => ({ x: Math.floor(width * f), y: height - 1 }));
    return [{ x: 0, y: 0 }, { x: width - 1, y: 0 }, { x: width - 1, y: height - 1 }, ...edge]
      .filter(({ x, y }) => [0, 1, 2].every(c => pixels.readUInt8(y * stride + x * channels + c) > 200))
      .map(({ x, y }) => `${board} ${String(x)},${String(y)}`);
  });
  assert.deepEqual(light, []);
});
