import { describe, expect, it } from 'vitest';
import { maskAddresses, MAX_STORED_ALIASES, PrivacyMasker, type AliasTable } from './mask';

function memoryStore(initial: AliasTable | null = null) {
  let saved = initial;
  return {
    load: () => (saved ? structuredClone(saved) : null),
    save: (table: AliasTable) => {
      saved = structuredClone(table);
    },
    get saved() {
      return saved;
    },
  };
}

const hash = (value: string) => Promise.resolve(`h(${value})`);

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

  it('replaces system and guest names with kind aliases everywhere', async () => {
    const out = await new PrivacyMasker(memoryStore(), hash).mask(fleet);
    expect(out.systems.map(s => ('hostname' in s ? s.hostname : s.name))).toEqual([
      'node-1',
      'storage-1',
      'lxc-1',
    ]);
    expect(out.systems[2]).toMatchObject({ node: 'node-1', vmid: 104, guest_type: 'lxc' });
    expect(out.note).toBe('share from storage-1 mounted inside lxc-1 on ••••.internal');
  });

  it('masks addresses and people', async () => {
    const out = await new PrivacyMasker(memoryStore(), hash).mask(fleet);
    expect(out.systems[0]).toMatchObject({ ip: '192.•.•.•' });
    expect(out.sessions[0]).toEqual({ username: 'user 1', device: 'Living room TV' });
  });

  it('keeps ids, roles and states verbatim', async () => {
    const out = await new PrivacyMasker(memoryStore(), hash).mask({
      username: 'operator',
      role: 'admin',
      user_id: 'admin',
      status: 'running',
    });
    expect(out).toEqual({ username: 'user 1', role: 'admin', user_id: 'admin', status: 'running' });
  });

  it('never rewrites object keys', async () => {
    const masker = new PrivacyMasker(memoryStore(), hash);
    await masker.mask({ hostname: 'node-alpha', system_type: 'proxmox-ve' });
    const out = await masker.mask({ by_host: { 'node-alpha': 1, '192.0.2.1': 2 } });
    expect(Object.keys(out.by_host)).toEqual(['node-alpha', '192.0.2.1']);
  });

  it('leaves generic values and os names unaliased', async () => {
    const out = await new PrivacyMasker(memoryStore(), hash).mask({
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

  it('stores only hashed names, and keeps aliases stable across pages', async () => {
    const store = memoryStore();
    await new PrivacyMasker(store, hash).mask({ hostname: 'node-alpha', system_type: 'pve' });
    await new PrivacyMasker(store, hash).mask({ hostname: 'node-beta', system_type: 'pve' });
    expect(Object.keys(store.saved ?? {})).toEqual(['h(name:node-alpha)', 'h(name:node-beta)']);
    expect(Object.values(store.saved ?? {})).toEqual(['node-1', 'node-2']);
    const later = new PrivacyMasker(store, hash);
    expect((await later.mask({ hostname: 'node-beta', system_type: 'pve' })).hostname).toBe(
      'node-2',
    );
    expect(later.maskText('node-beta')).toBe('node-2');
  });

  it('caps the stored table', async () => {
    const full = Object.fromEntries(
      Array.from({ length: MAX_STORED_ALIASES }, (_, i) => [`k${String(i)}`, `x-${String(i)}`]),
    );
    const store = memoryStore(full);
    const masker = new PrivacyMasker(store, hash);
    const out = await masker.mask({ hostname: 'node-alpha', system_type: 'pve' });
    expect(out.hostname).toBe('node-1');
    expect(Object.keys(store.saved ?? {})).toHaveLength(MAX_STORED_ALIASES);
  });

  it('numbers people in order of first sight', async () => {
    const masker = new PrivacyMasker(memoryStore(), hash);
    const out = await masker.mask([
      { user: 'alex' },
      { user: 'sam' },
      { user: 'jo' },
      { user: 'alex' },
    ]);
    expect(out.map(r => r.user)).toEqual(['user 1', 'user 2', 'user 3', 'user 1']);
  });

  it('aliases mesh members by label', async () => {
    const out = await new PrivacyMasker(memoryStore(), hash).mask({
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
