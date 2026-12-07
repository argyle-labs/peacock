import { strict as assert } from 'node:assert';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderBoards, renderDesigns, withBoardPage } from './boards.mjs';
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

it('gives boards no WebRTC and sends no UDP', async () => {
  assert.deepEqual(await udpPackets('webrtc'), { result: 'blocked', packets: 0 });
});

it('sends no WebRTC UDP from a fresh iframe', async () => {
  assert.deepEqual(await udpPackets('webrtc-iframe'), { result: 'blocked', packets: 0 });
});

it('sends no WebRTC UDP on the launch flags alone', async () => {
  const { result, packets } = await udpPackets('webrtc', { stubWebRtc: false });
  assert.equal(result, 'created');
  assert.equal(packets, 0);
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

it('sets a real design board in the bundled Inter', async () => {
  const fonts = await withBoardPage(path.join(repoRoot, 'docs/design/boards'), async (page, urlOf, refused) => {
    await page.goto(urlOf('SignIn.dc.html'));
    await Promise.race([page.locator('[id="sign-in-phone"] ~ .frame').first().waitFor(), refused]);
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(() => [...document.fonts].map(font => `${font.family} ${font.status}`));
  });
  assert.deepEqual(fonts, ['Inter loaded']);
});

const size = png => [png.readUInt32BE(16), png.readUInt32BE(20)];

it('renders a story design in each theme at each of its viewports', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  try {
    const boards = path.join(repoRoot, 'docs/design/boards');
    const designs = [
      { id: 'accounts/sign-in', step: '_story', board: 'SignIn.dc.html', anchor: 'sign-in-phone', viewport: 'phone' },
      { id: 'systems/open-a-system', step: 'detail', board: 'SystemDetail.dc.html', anchor: 'open-a-system-detail-foldable', viewport: 'foldable' },
      { id: 'systems/open-a-system', step: '_story', board: 'SystemDetail.dc.html', anchor: 'open-a-system-tablet', viewport: 'tablet' },
      { id: 'systems/open-a-system', step: '_story', board: 'SystemDetail.dc.html', anchor: 'open-a-system-desktop', viewport: 'desktop' },
    ];
    const written = await renderDesigns(boards, out, designs);
    assert.deepEqual(
      written.map(file => path.relative(out, file)),
      [
        'accounts/sign-in/design/_story.light.phone.png',
        'accounts/sign-in/design/_story.dark.phone.png',
        'systems/open-a-system/design/detail.light.foldable.png',
        'systems/open-a-system/design/detail.dark.foldable.png',
        'systems/open-a-system/design/_story.light.tablet.png',
        'systems/open-a-system/design/_story.dark.tablet.png',
        'systems/open-a-system/design/_story.light.desktop.png',
        'systems/open-a-system/design/_story.dark.desktop.png',
      ],
    );
    const [light, dark] = written.slice(0, 2).map(file => readFileSync(file));
    assert.deepEqual(size(light), [390, 844]);
    assert.deepEqual(size(dark), [390, 844]);
    assert.notDeepEqual(light, dark);
    assert.deepEqual(size(readFileSync(written[2])), [690, 840]);
    assert.deepEqual(size(readFileSync(written[4])), [820, 1180]);
    assert.deepEqual(size(readFileSync(written[6])), [1280, 860]);
    const again = await renderDesigns(boards, out, designs.slice(0, 1));
    assert.deepEqual(readFileSync(again[0]), light);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a design whose frame is not a design viewport wide', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  try {
    await assert.rejects(
      renderDesigns(fixtures, out, [{ id: 'a/b', step: '_story', board: 'Odd.dc.html', anchor: 'odd' }]),
      /500px wide, not a design viewport/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a design whose frame is drawn at another viewport than its anchor declares', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  try {
    await assert.rejects(
      renderDesigns(path.join(repoRoot, 'docs/design/boards'), out, [
        { id: 'accounts/sign-in', step: '_story', board: 'SignIn.dc.html', anchor: 'sign-in-phone', viewport: 'tablet' },
      ]),
      /light frame #sign-in-phone is phone, not tablet/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a design whose list cuts a block or leaves a heading without its content', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  const design = anchor => [{ id: 'a/b', step: '_story', board: 'Cut.dc.html', anchor, viewport: 'phone' }];
  try {
    await assert.rejects(renderDesigns(fixtures, out, design('cut-row')), /light frame #cut-row cuts "crosses the edge" at the bottom of its list/);
    await assert.rejects(renderDesigns(fixtures, out, design('cut-heading')), /cuts "Orphan heading"/);
    assert.equal((await renderDesigns(fixtures, out, design('cut-none'))).length, 2);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('skips a later-tier story with no frames yet while the designs gate warns, and fails it otherwise', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  const pending = ({ declared = false, mvp = false } = {}) => [
    { id: 'a/pending', step: '_story', board: 'Pending.dc.html', anchor: 'pending-phone', viewport: 'phone', story: 'pending', declared, mvp },
    { id: 'a/pending', step: '_story', board: 'Pending.dc.html', anchor: 'pending-tablet', viewport: 'tablet', story: 'pending', declared, mvp },
  ];
  try {
    const warnings = [];
    assert.deepEqual(await renderDesigns(fixtures, out, pending(), { gate: 'warn', warn: message => warnings.push(message) }), []);
    assert.deepEqual(warnings, ['a/pending: design pending, Pending.dc.html has no frames for #pending']);
    await assert.rejects(renderDesigns(fixtures, out, pending()), /a\/pending: design pending, Pending\.dc\.html has no frames for #pending/);
    await assert.rejects(renderDesigns(fixtures, out, pending({ declared: true }), { gate: 'warn' }), /design pending/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails an mvp story with no frames even while the designs gate warns', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  const design = { id: 'a/pending', step: '_story', board: 'Pending.dc.html', anchor: 'pending-phone', viewport: 'phone', story: 'pending', declared: false, mvp: true };
  try {
    const warnings = [];
    await assert.rejects(
      renderDesigns(fixtures, out, [design], { gate: 'warn', warn: message => warnings.push(message) }),
      /a\/pending: design pending, Pending\.dc\.html has no frames for #pending/,
    );
    assert.deepEqual(warnings, []);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a drawn story on a missing frame even while the designs gate warns', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  const design = { id: 'a/drawn', step: '_story', board: 'Pending.dc.html', anchor: 'drawn-tablet', viewport: 'tablet', story: 'drawn', declared: false };
  try {
    const started = Date.now();
    await assert.rejects(renderDesigns(fixtures, out, [design], { gate: 'warn' }), /Pending\.dc\.html has no frame #drawn-tablet/);
    assert.ok(Date.now() - started < 10_000);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a design whose board has no frame at its anchor', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  try {
    await assert.rejects(
      renderDesigns(fixtures, out, [{ id: 'a/b', step: '_story', board: 'Odd.dc.html', anchor: 'odd-tablet', viewport: 'tablet' }]),
      /Odd\.dc\.html has no frame #odd-tablet/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

it('fails a design whose board requests a resource the render refuses', async () => {
  const out = mkdtempSync(path.join(tmpdir(), 'designs-'));
  try {
    await assert.rejects(
      renderDesigns(fixtures, out, [{ id: 'a/b', step: '_story', board: 'Refused.dc.html', anchor: 'refused' }]),
      /refuses: https:\/\/cdn\.example\.invalid\/react\.js/,
    );
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
