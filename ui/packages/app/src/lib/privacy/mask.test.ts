import { describe, expect, it } from 'vitest';
import { maskAddresses, PrivacyMasker } from './mask';

describe('maskAddresses', () => {
  it.each([
    ['http://192.0.2.104:32400', 'http://192.•.•.•:32400'],
    ['http://198.51.100.14:32400', 'http://198.•.•.•:32400'],
    ['http://[fd00::104]:32400', 'http://[fd00::•]:32400'],
    ['fe80:0:0:0:1:2:3:4', 'fe80::•'],
    ['::1', '::•'],
    ['https://media.example.internal', 'https://••••.internal'],
    ['https://media.example.net:32400', 'https://••••.••••:32400'],
    ['https://ghcr.io/v2/org/app', 'https://••••.••••/v2/org/app'],
    ['nas-1.lan', '••••.lan'],
    ['nas-1.example.internal/share', '••••.internal/share'],
  ])('masks %s', (input, expected) => {
    expect(maskAddresses(input)).toBe(expected);
  });

  it.each([
    'started 12:00:05',
    'version 1.42.1',
    'compose.yml',
    'config.app.json',
    'lscr.io/linuxserver/sonarr:latest',
    'ghcr.io/org/app@sha256:abc',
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
    const out = new PrivacyMasker().mask(fleet);
    expect(out.systems.map(s => ('hostname' in s ? s.hostname : s.name))).toEqual([
      'node-1',
      'storage-1',
      'lxc-1',
    ]);
    expect(out.systems[2]).toMatchObject({ node: 'node-1', vmid: 104, guest_type: 'lxc' });
    expect(out.note).toBe('share from storage-1 mounted inside lxc-1 on ••••.internal');
  });

  it('masks addresses and people', () => {
    const out = new PrivacyMasker().mask(fleet);
    expect(out.systems[0]).toMatchObject({ ip: '192.•.•.•' });
    expect(out.sessions[0]).toEqual({ username: 'user 1', device: 'Living room TV' });
  });

  it('keeps ids, roles and states verbatim', () => {
    const out = new PrivacyMasker().mask({
      username: 'operator',
      role: 'admin',
      user_id: 'admin',
      status: 'running',
    });
    expect(out).toEqual({ username: 'user 1', role: 'admin', user_id: 'admin', status: 'running' });
  });

  it('never rewrites object keys', () => {
    const masker = new PrivacyMasker();
    masker.mask({ hostname: 'node-alpha', system_type: 'proxmox-ve' });
    const out = masker.mask({ by_host: { 'node-alpha': 1, '192.0.2.1': 2 } });
    expect(Object.keys(out.by_host)).toEqual(['node-alpha', '192.0.2.1']);
  });

  it('leaves generic values and os names unaliased', () => {
    const out = new PrivacyMasker().mask({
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

  it('keeps aliases stable across pages and reports each new one', () => {
    const seen: [string, string][] = [];
    const masker = new PrivacyMasker((name, alias) => seen.push([name, alias]));
    masker.mask({ hostname: 'node-alpha', system_type: 'pve' });
    masker.mask({ hostname: 'node-beta', system_type: 'pve' });
    expect(masker.mask({ hostname: 'node-beta', system_type: 'pve' }).hostname).toBe('node-2');
    expect(masker.maskText('node-beta')).toBe('node-2');
    expect(seen).toEqual([
      ['node-alpha', 'node-1'],
      ['node-beta', 'node-2'],
    ]);
  });

  it('adopts aliases another tab assigned without reusing a taken alias', () => {
    const masker = new PrivacyMasker();
    masker.adopt('node-alpha', 'node-7');
    masker.adopt('node-beta', 'node-7');
    expect(masker.mask({ hostname: 'node-alpha', system_type: 'pve' }).hostname).toBe('node-7');
    expect(masker.mask({ hostname: 'node-beta', system_type: 'pve' }).hostname).toBe('node-1');
    expect(masker.aliases()).toEqual([
      ['node-alpha', 'node-7'],
      ['node-beta', 'node-1'],
    ]);
  });

  it('masks camelCase spec shapes', () => {
    const masker = new PrivacyMasker();
    const info = masker.mask({
      hostname: 'node-alpha',
      systemType: 'proxmox-ve',
      systemTypeLabel: 'Proxmox VE',
      cluster: 'cluster-alpha',
      parentPeerId: 'peer-node-alpha',
      parentKind: 'proxmox',
      primaryIpv4: '192.0.2.10',
    });
    expect(info).toEqual({
      hostname: 'node-1',
      systemType: 'proxmox-ve',
      systemTypeLabel: 'Proxmox VE',
      cluster: 'cluster-1',
      parentPeerId: 'peer-node-alpha',
      parentKind: 'proxmox',
      primaryIpv4: '192.•.•.•',
    });
    const health = masker.mask({
      displayName: 'nas-alpha',
      machineId: 'm-1',
      healthy: true,
      version: '1.2.3',
    });
    expect(health).toEqual({
      displayName: 'system-1',
      machineId: 'm-1',
      healthy: true,
      version: '1.2.3',
    });
    expect(masker.mask({ peerId: 'peer-nas-alpha', rowsRemoved: 2 })).toEqual({
      peerId: 'peer-nas-alpha',
      rowsRemoved: 2,
    });
  });

  it('numbers people in order of first sight', () => {
    const masker = new PrivacyMasker();
    const out = masker.mask([{ user: 'alex' }, { user: 'sam' }, { user: 'jo' }, { user: 'alex' }]);
    expect(out.map(r => r.user)).toEqual(['user 1', 'user 2', 'user 3', 'user 1']);
  });

  it('aliases mesh members by label', () => {
    const out = new PrivacyMasker().mask({
      members: [
        {
          id: 'm1',
          label: 'workstation-alpha',
          peer_id: 'peer-workstation-alpha',
          origin: 'http://192.0.2.11:12000',
          addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.11:12000' }],
        },
      ],
    });
    expect(out.members[0]).toMatchObject({
      label: 'system-1',
      peer_id: 'peer-workstation-alpha',
      origin: 'http://192.•.•.•:12000',
      addresses: [{ kind_label: 'LAN', value: '192.•.•.•:12000' }],
    });
  });
});
