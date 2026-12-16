import { describe, expect, it } from 'vitest';
import { maskAddresses, PrivacyMasker, type Claim } from './mask';

const masker = () =>
  new PrivacyMasker(
    'tab-a',
    () => undefined,
    () => 1,
  );

describe('maskAddresses', () => {
  it.each([
    ['http://192.0.2.104:32400', 'http://192.•.•.•:32400'],
    ['http://198.51.100.14:32400', 'http://198.•.•.•:32400'],
    ['http://[fd00::104]:32400', 'http://[fd00::•]:32400'],
    ['fe80:0:0:0:1:2:3:4', 'fe80::•'],
    ['::1', '::•'],
    ['x192.0.2.3', 'x192.•.•.•'],
    ['https://media.example.internal', 'https://••••.internal'],
    ['https://media.example.net:32400', 'https://••••.••••:32400'],
    ['https://ghcr.io/v2/org/app', 'https://••••.••••/v2/org/app'],
    ['nas-1.lan', '••••.lan'],
    ['nas-1.example.internal/share', '••••.internal/share'],
    ['admin@nas.example.com', 'admin@••••.••••'],
    ['https://u:p@host.example.com/x', 'https://u:p@••••.••••/x'],
    ['gitea.example.com/org/repo', '••••.••••/org/repo'],
    ['files.example.sh', '••••.••••'],
    ['git.example.rs', '••••.••••'],
    ['config.app.json', '••••.••••'],
    ['nas.corp', '••••.••••'],
    ['pve1.intra', '••••.••••'],
    ['plex.argyle', '••••.••••'],
    ['node.mesh', '••••.••••'],
    ['vault.priv', '••••.••••'],
    ['box.homelab', '••••.••••'],
    ['app.localhost', '••••.••••'],
    ['site.test', '••••.••••'],
    ['host.example', '••••.••••'],
    ['gitea.invalid', '••••.••••'],
    ['storage.lab', '••••.••••'],
    ['lscr.io/linuxserver/sonarr:latest', '••••.••••/linuxserver/sonarr:latest'],
  ])('masks %s', (input, expected) => {
    expect(maskAddresses(input)).toBe(expected);
  });

  it.each([
    'notify.list',
    'system.update',
    'system.history',
    'lib.design.ts',
    'mask.test.ts',
    'app.svelte',
  ])('keeps %s readable', input => {
    expect(maskAddresses(input)).toBe(input);
  });

  it.each([
    ['nas.lab', '••••.••••'],
    ['nas.lan.json', '••••.••••'],
    ['system.host', '••••.••••'],
    ['config.app.json', '••••.••••'],
  ])('masks %s', (input, expected) => {
    expect(maskAddresses(input)).toBe(expected);
  });

  it.each([
    'started 12:00:05',
    'version 1.42.1',
    'compose.yml',
    'install.sh',
    '2026-12-14T12:00:00.123Z',
    '4 cores · 3.1/8 GB',
  ])('leaves %s alone', text => {
    expect(maskAddresses(text)).toBe(text);
  });
});

describe('PrivacyMasker', () => {
  const fleet = {
    systems: [
      { id: 'a1', hostname: 'node-alpha', system_type: 'proxmox-ve', ip: '192.0.2.10' },
      { id: 'b2', hostname: 'nas-alpha', system_type: 'unraid', ip: '192.0.2.20' },
      { id: 'c3', name: 'media-alpha', vmid: 104, guest_type: 'lxc', node: 'node-alpha' },
    ],
    sessions: [{ username: 'alex', device: 'Living room TV' }],
    note: 'share from nas-alpha mounted inside media-alpha on node-alpha.example.internal',
  };

  it('replaces system and guest names with kind aliases everywhere', () => {
    const out = masker().mask(fleet);
    expect(out.systems.map(s => ('hostname' in s ? s.hostname : s.name))).toEqual([
      '◆node-1',
      '◆storage-1',
      '◆lxc-1',
    ]);
    expect(out.systems[2]).toMatchObject({ node: '◆node-1', vmid: 104, guest_type: 'lxc' });
    expect(out.note).toBe('share from ◆storage-1 mounted inside ◆lxc-1 on ••••.internal');
  });

  it('masks addresses and people', () => {
    const out = masker().mask(fleet);
    expect(out.systems[0]).toMatchObject({ ip: '192.•.•.•' });
    expect(out.sessions[0]).toEqual({ username: '◆user 1', device: 'Living room TV' });
  });

  it('keeps enum-like ids, roles and states', () => {
    const out = masker().mask({
      username: 'operator',
      role: 'admin',
      user_id: 'admin',
      status: 'running',
      system_type: 'proxmox-ve',
    });
    expect(out).toEqual({
      username: '◆user 1',
      role: 'admin',
      user_id: 'admin',
      status: 'running',
      system_type: 'proxmox-ve',
    });
  });

  it('masks inside allow-listed keys', () => {
    const out = masker().mask({
      status: { host: 'gamma-box', addr: '198.51.100.9' },
      state: 'unreachable via 203.0.113.4',
      node_id: 'gamma-box',
    });
    expect(out).toEqual({
      status: { host: '◆system-1', addr: '198.•.•.•' },
      state: 'unreachable via 203.•.•.•',
      node_id: '◆system-1',
    });
  });

  it('masks object keys', () => {
    const m = masker();
    m.mask({ hostname: 'node-alpha', system_type: 'proxmox-ve' });
    const out = m.mask({ by_host: { 'node-alpha': 1, '192.0.2.1': 2 } });
    expect(Object.keys(out.by_host)).toEqual(['◆node-1', '192.•.•.•']);
  });

  it('matches name keys by pattern', () => {
    const out = masker().mask({ hostName: 'delta-box', backupServerName: 'zeta-box' });
    expect(out).toEqual({ hostName: '◆system-1', backupServerName: '◆system-2' });
  });

  it('masks learned names anywhere in text, including suffixed forms', () => {
    const m = masker();
    m.learn([]);
    m.mask({ hostname: 'epsilon', system_type: 'pve' });
    const out = m.mask({
      notifications: [{ title: 'EPSILON-2 is down', body: 'restarted epsilon.service on Epsilon' }],
    });
    expect(out.notifications[0]).toEqual({
      title: '◆node-1-2 is down',
      body: 'restarted ◆node-1.service on ◆node-1',
    });
  });

  it('leaves generic values and os names unaliased', () => {
    const out = masker().mask({
      name: 'debian',
      os: 'linux',
      host: 'localhost',
      node: 'proxmox',
      system: '42',
    });
    expect(out).toEqual({
      name: 'debian',
      os: 'linux',
      host: 'localhost',
      node: 'proxmox',
      system: '42',
    });
  });

  it('keeps aliases stable across pages and announces each claim', () => {
    const seen: [string, string][] = [];
    const m = new PrivacyMasker(
      'tab-a',
      (name, claim) => seen.push([name, claim.alias]),
      () => 1,
    );
    m.mask({ hostname: 'node-alpha', system_type: 'pve' });
    m.mask({ hostname: 'node-beta', system_type: 'pve' });
    expect(m.mask({ hostname: 'node-beta', system_type: 'pve' }).hostname).toBe('◆node-2');
    expect(m.maskText('node-beta')).toBe('◆node-2');
    expect(seen).toEqual([
      ['node-alpha', '◆node-1'],
      ['node-beta', '◆node-2'],
    ]);
  });

  it('converges every tab on the earliest claim', () => {
    const tabs = new Map<string, PrivacyMasker>();
    const queue: [string, string, Claim][] = [];
    const make = (tab: string, stamp: number) => {
      const m = new PrivacyMasker(
        tab,
        (name, claim) => queue.push([tab, name, claim]),
        () => stamp,
      );
      tabs.set(tab, m);
      return m;
    };
    const a = make('tab-a', 1);
    const b = make('tab-b', 2);
    a.mask({ hostname: 'node-alpha', system_type: 'pve' });
    b.mask({ hostname: 'node-beta', system_type: 'pve' });
    b.mask({ hostname: 'node-alpha', system_type: 'pve' });
    while (queue.length > 0) {
      const [from, name, claim] = queue.shift() ?? ['', '', { alias: '', stamp: 0, tab: '' }];
      for (const [tab, m] of tabs) if (tab !== from) m.receive(name, claim);
    }
    const mapping = (m: PrivacyMasker) => Object.fromEntries(m.aliases());
    expect(mapping(a)).toEqual(mapping(b));
    expect(mapping(a)['node-alpha']).toBe('◆node-1');
    expect(new Set(Object.values(mapping(a))).size).toBe(2);
  });

  it('numbers people in order of first sight', () => {
    const out = masker().mask([
      { user: 'alex' },
      { user: 'sam' },
      { user: 'joan' },
      { user: 'alex' },
    ]);
    expect(out.map(r => r.user)).toEqual(['◆user 1', '◆user 2', '◆user 3', '◆user 1']);
  });

  it('masks camelCase spec shapes', () => {
    const m = masker();
    m.learn([]);
    const info = m.mask({
      hostname: 'node-alpha',
      systemType: 'proxmox-ve',
      systemTypeLabel: 'Proxmox VE',
      cluster: 'cluster-alpha',
      parentPeerId: 'peer-node-alpha',
      parentKind: 'proxmox',
      primaryIpv4: '192.0.2.10',
    });
    expect(info).toEqual({
      hostname: '◆node-1',
      systemType: 'proxmox-ve',
      systemTypeLabel: 'Proxmox VE',
      cluster: '◆cluster-1',
      parentPeerId: 'peer-◆node-1',
      parentKind: 'proxmox',
      primaryIpv4: '192.•.•.•',
    });
    const health = m.mask({ displayName: 'nas-alpha', machineId: 'm-1', healthy: true });
    expect(health).toEqual({ displayName: '◆system-1', machineId: 'm-1', healthy: true });
  });

  it('aliases mesh members by label', () => {
    const m = masker();
    m.learn([]);
    const out = m.mask({
      members: [
        {
          id: 'm1',
          label: 'workstation-alpha',
          peer_id: 'peer-workstation-alpha',
          origin: 'http://192.0.2.11:12000',
        },
      ],
    });
    expect(out.members[0]).toEqual({
      id: 'm1',
      label: '◆system-1',
      peer_id: 'peer-◆system-1',
      origin: 'http://192.•.•.•:12000',
    });
  });
});

describe('aliases from other tabs', () => {
  it('ignores an alias without the mark', () => {
    const m = new PrivacyMasker(
      'tab-b',
      () => undefined,
      () => 5,
    );
    m.receive('node-alpha', { alias: 'node-1', stamp: 1, tab: 'tab-a' });
    expect(m.aliases()).toEqual([]);
  });
});

describe('inventory learning', () => {
  it('fails closed on host-like tokens until the inventory is loaded', () => {
    const m = masker();
    expect(m.maskText('Backup on node-7 failed')).toBe('Backup on host-• failed');
    m.learn([{ name: 'node-7', prefix: 'node-' }]);
    expect(m.maskText('Backup on node-7 failed')).toBe('Backup on ◆node-1 failed');
  });

  it('masks learned names in free text that has no structure to go on', () => {
    const m = masker();
    m.learn([
      { name: 'ct-media', prefix: 'lxc-' },
      { name: 'Alice', prefix: 'user ' },
    ]);
    expect(m.mask({ title: 'Alice restarted ct-media' })).toEqual({
      title: '◆user 1 restarted ◆lxc-1',
    });
  });

  it('keeps aliases it handed out when failing closed', () => {
    const m = masker();
    m.mask({ hostname: 'nas-9', system_type: 'unraid' });
    expect(m.maskText('◆storage-1 is full')).toBe('◆storage-1 is full');
  });
});

describe('over-masking', () => {
  it('rewrites a key only when the whole key is a learned name', () => {
    const m = masker();
    m.learn([{ name: 'media', prefix: 'service-' }]);
    expect(m.mask({ mediaTypes: ['Audiobooks'], media: 1 })).toEqual({
      mediaTypes: ['Audiobooks'],
      '◆service-1': 1,
    });
  });

  it('masks names in text only at word boundaries', () => {
    const m = masker();
    m.learn([{ name: 'media', prefix: 'service-' }]);
    expect(m.maskText('mediaTypes and multimedia stay; media and media-2 go')).toBe(
      'mediaTypes and multimedia stay; ◆service-1 and ◆service-1-2 go',
    );
  });

  it('still masks an address used as a key', () => {
    const m = masker();
    m.learn([]);
    expect(Object.keys(m.mask({ '192.0.2.4': true }))).toEqual(['192.•.•.•']);
  });
});
