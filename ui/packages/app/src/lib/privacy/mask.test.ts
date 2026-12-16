import { describe, expect, it } from 'vitest';
import { maskAddresses, PrivacyMasker, type AliasTable } from './mask';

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

describe('maskAddresses', () => {
  it.each([
    ['http://10.0.0.104:32400', 'http://10.•.•.•:32400'],
    ['http://100.64.0.14:32400', 'http://100.•.•.•:32400'],
    ['http://[fd00::104]:32400', 'http://[fd00::•]:32400'],
    ['fe80:0:0:0:1:2:3:4', 'fe80::•'],
    ['::1', '::•'],
    ['https://plex.home', 'https://••••.home'],
    ['https://plex.example.net:32400', 'https://••••.••••:32400'],
    ['frigg.lan', '••••.lan'],
  ])('masks %s', (input, expected) => {
    expect(maskAddresses(input)).toBe(expected);
  });

  it.each([
    'started 12:00:05',
    'version 1.42.1',
    'compose.yml',
    '2026-12-14T12:00:00.123Z',
    '4 cores · 3.1/8 GB',
  ])('leaves %s alone', text => {
    expect(maskAddresses(text)).toBe(text);
  });
});

describe('PrivacyMasker', () => {
  const fleet = {
    systems: [
      { id: 'a1', hostname: 'frigg', system_type: 'proxmox-ve', ip: '192.168.1.10' },
      { id: 'b2', hostname: 'willow', system_type: 'unraid', ip: '192.168.1.20' },
      { id: 'c3', name: 'njord', vmid: 104, guest_type: 'lxc', node: 'frigg' },
    ],
    sessions: [{ username: 'alex', device: 'Living room TV' }],
    note: 'share from willow mounted inside njord on frigg.home',
  };

  it('replaces system and guest names with kind aliases everywhere', () => {
    const masker = new PrivacyMasker(memoryStore());
    const out = masker.mask(fleet);
    expect(out.systems.map(s => ('hostname' in s ? s.hostname : s.name))).toEqual([
      'node-1',
      'storage-1',
      'lxc-1',
    ]);
    expect(out.systems[2]).toMatchObject({ node: 'node-1', vmid: 104, guest_type: 'lxc' });
    expect(out.note).toBe('share from storage-1 mounted inside lxc-1 on ••••.home');
  });

  it('masks addresses and people', () => {
    const out = new PrivacyMasker(memoryStore()).mask(fleet);
    expect(out.systems[0]).toMatchObject({ ip: '192.•.•.•' });
    expect(out.sessions[0]).toEqual({ username: 'user 1', device: 'Living room TV' });
  });

  it('keeps ids, roles and states verbatim', () => {
    const out = new PrivacyMasker(memoryStore()).mask({
      username: 'admin',
      role: 'admin',
      user_id: 'admin',
      status: 'running',
    });
    expect(out).toEqual({ username: 'user 1', role: 'admin', user_id: 'admin', status: 'running' });
  });

  it('keeps aliases stable across pages and sessions', () => {
    const store = memoryStore();
    new PrivacyMasker(store).mask({ hostname: 'frigg', system_type: 'proxmox-ve' });
    new PrivacyMasker(store).mask({ hostname: 'odin', system_type: 'proxmox-ve' });
    const later = new PrivacyMasker(store);
    expect(later.maskText('frigg then odin')).toBe('node-1 then node-2');
    expect(later.mask({ hostname: 'odin', system_type: 'proxmox-ve' }).hostname).toBe('node-2');
  });

  it('numbers people in order of first sight', () => {
    const masker = new PrivacyMasker(memoryStore());
    const out = masker.mask([{ user: 'alex' }, { user: 'sam' }, { user: 'jo' }, { user: 'alex' }]);
    expect(out.map(r => r.user)).toEqual(['user 1', 'user 2', 'user 3', 'user 1']);
  });

  it('aliases mesh members by label', () => {
    const out = new PrivacyMasker(memoryStore()).mask({
      members: [
        {
          id: 'm1',
          label: 'thor',
          peer_id: 'peer-thor',
          origin: 'http://192.0.2.11:12000',
          addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.11:12000' }],
        },
      ],
    });
    expect(out.members[0]).toMatchObject({
      label: 'system-1',
      peer_id: 'peer-thor',
      origin: 'http://192.•.•.•:12000',
      addresses: [{ kind_label: 'LAN', value: '192.•.•.•:12000' }],
    });
  });
});
