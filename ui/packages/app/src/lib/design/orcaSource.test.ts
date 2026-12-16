import { describe, expect, it } from 'vitest';
import { fleet } from '../../../e2e/journeys/fixtures';
import type { MeshInstance, TopologyClaim, TopologyFacts } from '$lib/client/types.gen';
import { toCatalog, toNotification } from './orcaSource.svelte';
import { toSystem, toTopology } from './topology';

describe('orca design source', () => {
  it('maps mesh members to systems with only the facts orca reports', () => {
    const [node, nas] = fleet.members;
    const system = nas && toSystem(nas, fleet.members);
    expect(system).toMatchObject({
      id: nas?.id,
      name: 'nas-1',
      status: 'Healthy',
      address: '192.0.2.11:12000',
      usage: null,
      disks: [],
      shares: [],
    });
    expect(system?.updates).toEqual([
      {
        id: `${nas?.id ?? ''}-orca`,
        name: 'orca',
        from: '0.2.5',
        to: '0.2.6-rc.3',
        state: 'available',
      },
    ]);
    expect(node && toSystem(node, fleet.members).status).toBe('Unknown');
  });

  it('maps a notification to its owner and its in-app target', () => {
    const now = Date.UTC(2026, 11, 4, 12);
    const n = toNotification(
      {
        key: 'k1',
        title: 'Backup failed',
        body: 'Offsite copy failed',
        source: 'backup',
        severity: 'critical',
        actionable: true,
        audience: 'user',
        state: 'active',
        sourceRef: '/systems/abc',
        createdAt: now - 5 * 60_000,
        updatedAt: now,
      },
      'user-1',
      now,
    );
    expect(n).toMatchObject({
      id: 'k1',
      user: 'user-1',
      read: false,
      severity: 'error',
      ageMin: 5,
      target: { kind: 'system', id: 'abc' },
    });
  });

  it('drops a sourceRef that is not an app page', () => {
    const n = toNotification(
      {
        key: 'k2',
        title: 't',
        source: 's',
        severity: 'info',
        actionable: false,
        audience: 'user',
        state: 'dismissed',
        sourceRef: 'GH-123',
        createdAt: 0,
        updatedAt: 0,
      },
      'u',
      0,
    );
    expect(n.target).toBeNull();
    expect(n.read).toBe(true);
  });

  it('maps plugins to the catalog with install state', () => {
    expect(
      toCatalog(
        {
          name: 'plex',
          toolCount: 4,
          status: 'loaded',
          sideloaded: false,
          installedVersion: '1.0.0',
        },
        'sys-1',
      ),
    ).toMatchObject({ id: 'plex', installedOn: ['sys-1'], unsigned: false });
  });

  describe('topology from system.list', () => {
    const member = (
      id: string,
      label: string,
      system: TopologyFacts | null,
      health = 'up',
    ): MeshInstance => ({
      addresses: [],
      available_versions: [],
      health,
      id,
      label,
      origin: '',
      peer_id: `peer-${id}`,
      port: 12000,
      reachable_addrs: [],
      role: 'remote',
      update_available: false,
      system,
    });
    const guest = (id: string, name: string, runsOn: string, extra: Partial<TopologyClaim> = {}) =>
      ({
        id,
        name,
        kind: 'lxc',
        provider: 'proxmox',
        provider_instance: 'pve-a',
        runs_on: runsOn,
        state: 'running',
        uuid: `uuid-${id}`,
        ...extra,
      }) as TopologyClaim;
    const guests = [
      guest('101', 'ct-dns', 'node-a'),
      guest('102', 'ct-web', 'node-b', { state: 'stopped' }),
      guest('200', 'vm-desk', 'node-a', { kind: 'qemu', macs: ['AA:BB:CC:00:00:01'] }),
    ];
    const members = [
      member('a', 'node-a', {
        system_type: 'proxmox-ve',
        hostname: 'node-a',
        parent_peer_id: null,
        claims: guests,
      }),
      member('b', 'node-b', { system_type: 'proxmox-ve', hostname: 'node-b', claims: guests }),
      member(
        'c',
        'node-c',
        { system_type: 'proxmox-ve', hostname: 'node-c', claims: guests },
        'down',
      ),
      member('d', 'attic', { system_type: 'unraid', hostname: 'attic' }),
      member('e', 'desk', { system_type: 'macos', hostname: 'desk', macs: ['aa:bb:cc:00:00:01'] }),
      member('f', 'probe', { system_type: 'alpine' }, 'unknown'),
      member('g', 'loose', null, 'unknown'),
    ];
    const snapshot = {
      clusters: [
        { endpoint: 'pve-a', name: 'cluster-1', nodes: [], quorate: true },
        { endpoint: 'pve-b', name: 'cluster-1', nodes: [], quorate: true },
      ],
      cluster_membership: { 'peer-a': 'cluster-1', 'peer-b': 'cluster-1', 'peer-c': 'cluster-1' },
    };
    const systems = toTopology(members, snapshot);
    const named = (name: string) => systems.find(s => s.name === name);

    it('renders each reported cluster once and puts its members under it', () => {
      const clusters = systems.filter(s => s.kind === 'cluster');
      expect(clusters.map(c => c.name)).toEqual(['cluster-1']);
      for (const name of ['node-a', 'node-b', 'node-c'])
        expect(named(name)?.parent).toBe(clusters[0]?.id);
      expect(named('attic')?.parent).toBeNull();
    });

    it('adds each guest once, under the host it runs on', () => {
      expect(systems.filter(s => s.name === 'ct-dns')).toHaveLength(1);
      expect(named('ct-dns')).toMatchObject({ kind: 'lxc', parent: 'a', status: 'Healthy' });
      expect(named('ct-web')).toMatchObject({ parent: 'b', status: 'Idle' });
    });

    it('merges a guest claim into the member with the same MAC', () => {
      expect(named('vm-desk')).toBeUndefined();
      expect(named('desk')).toMatchObject({ kind: 'vm', parent: 'a' });
    });

    it('shows health exactly as orca reports it', () => {
      expect(named('node-a')?.status).toBe('Healthy');
      expect(named('node-c')?.status).toBe('Failed');
      expect(named('probe')?.status).toBe('Unknown');
      expect(named('loose')?.status).toBe('Unknown');
    });

    it('places a guest whose host is unknown under its cluster, marked', () => {
      const lost = [
        guest('301', 'ct-lost', 'pve-z'),
        guest('302', 'ct-bare', '', { runs_on: null }),
      ];
      const out = toTopology(
        [member('a', 'node-a', { hostname: 'node-a', claims: lost }), member('d', 'attic', null)],
        {
          clusters: [{ endpoint: 'x', name: 'cluster-1', nodes: [] }],
          cluster_membership: { 'peer-a': 'cluster-1' },
        },
      );
      const cluster = out.find(s => s.kind === 'cluster');
      for (const name of ['ct-lost', 'ct-bare']) {
        const g = out.find(s => s.name === name);
        expect(g?.parent).toBe(cluster?.id);
        expect(g?.os).toBe('LXC · host unknown');
      }
    });

    it('puts a guest with no known host at the top level when its reporter has no cluster', () => {
      const out = toTopology(
        [
          member('d', 'attic', {
            hostname: 'attic',
            claims: [guest('401', 'ct-solo', 'elsewhere')],
          }),
        ],
        null,
      );
      expect(out.find(s => s.name === 'ct-solo')).toMatchObject({
        parent: null,
        os: 'LXC · host unknown',
      });
    });

    it('keeps the copy of a guest whose host is known', () => {
      const out = toTopology(
        [
          member('a', 'node-a', {
            hostname: 'node-a',
            claims: [guest('501', 'ct-dup', '', { runs_on: null })],
          }),
          member('b', 'node-b', { hostname: 'node-b', claims: [guest('501', 'ct-dup', 'node-b')] }),
        ],
        null,
      );
      expect(out.filter(s => s.name === 'ct-dup')).toHaveLength(1);
      expect(out.find(s => s.name === 'ct-dup')).toMatchObject({ parent: 'b', os: 'LXC' });
    });

    it('ranks a matched host over a single-host fallback over an unknown host', () => {
      const docker = (runsOn: string | null) =>
        guest('601', 'web', '', { kind: 'lxc', provider: 'docker', runs_on: runsOn });
      const out = toTopology(
        [
          member('a', 'node-a', { hostname: 'node-a', claims: [docker('nowhere')] }),
          member('b', 'node-b', { hostname: 'node-b', claims: [docker(null)] }),
          member('c', 'node-c', { hostname: 'node-c', claims: [docker('node-c')] }),
          member('d', 'node-d', { hostname: 'node-d', claims: [docker(null)] }),
        ],
        null,
      );
      expect(out.filter(s => s.name === 'web')).toHaveLength(1);
      expect(out.find(s => s.name === 'web')?.parent).toBe('c');
      const fallback = toTopology(
        [
          member('a', 'node-a', { hostname: 'node-a', claims: [docker('nowhere')] }),
          member('b', 'node-b', { hostname: 'node-b', claims: [docker(null)] }),
        ],
        null,
      );
      expect(fallback.find(s => s.name === 'web')).toMatchObject({ parent: 'b', os: 'LXC' });
    });

    it('prefers the cluster placement for a guest seen from inside and outside a cluster', () => {
      const lost = guest('701', 'ct-twice', 'pve-z');
      for (const order of [
        ['a', 'd'],
        ['d', 'a'],
      ]) {
        const reporters = {
          a: member('a', 'node-a', { hostname: 'node-a', claims: [lost] }),
          d: member('d', 'attic', { hostname: 'attic', claims: [lost] }),
        };
        const out = toTopology(
          order.map(k => reporters[k as 'a' | 'd']),
          {
            clusters: [{ endpoint: 'x', name: 'cluster-1', nodes: [] }],
            cluster_membership: { 'peer-a': 'cluster-1' },
          },
        );
        const cluster = out.find(s => s.kind === 'cluster');
        expect(out.filter(s => s.name === 'ct-twice')).toHaveLength(1);
        expect(out.find(s => s.name === 'ct-twice')).toMatchObject({
          parent: cluster?.id,
          os: 'LXC · host unknown',
        });
      }
    });

    it('marks a member matched by MAC as a guest even when its host is unknown', () => {
      const out = toTopology(
        [
          member('a', 'node-a', {
            hostname: 'node-a',
            claims: [guest('801', 'vm-x', 'pve-z', { kind: 'qemu', macs: ['aa:00:00:00:00:09'] })],
          }),
          member('e', 'desk', { hostname: 'desk', macs: ['AA:00:00:00:00:09'] }),
        ],
        null,
      );
      expect(out.find(s => s.name === 'desk')).toMatchObject({ kind: 'vm', parent: null });
      expect(out.find(s => s.name === 'vm-x')).toBeUndefined();
    });

    it('keeps the first report when two reports tie on rank', () => {
      const lost = (n: string) => guest('901', `ct-${n}`, 'pve-z');
      const out = toTopology(
        [
          member('a', 'node-a', { hostname: 'node-a', claims: [lost('first')] }),
          member('b', 'node-b', { hostname: 'node-b', claims: [lost('second')] }),
        ],
        {
          clusters: [
            { endpoint: 'x', name: 'cluster-1', nodes: [] },
            { endpoint: 'y', name: 'cluster-2', nodes: [] },
          ],
          cluster_membership: { 'peer-a': 'cluster-1', 'peer-b': 'cluster-2' },
        },
      );
      expect(out.find(s => s.name === 'ct-first')?.parent).toBe('cluster:cluster-1');
      expect(out.find(s => s.name === 'ct-second')).toBeUndefined();
    });

    it('never lets an unknown host outside a cluster override a cluster placement', () => {
      const lost = guest('902', 'ct-kept', 'pve-z');
      const out = toTopology(
        [
          member('a', 'node-a', { hostname: 'node-a', claims: [lost] }),
          member('d', 'attic', { hostname: 'attic', claims: [lost] }),
        ],
        {
          clusters: [{ endpoint: 'x', name: 'cluster-1', nodes: [] }],
          cluster_membership: { 'peer-a': 'cluster-1' },
        },
      );
      expect(out.find(s => s.name === 'ct-kept')?.parent).toBe('cluster:cluster-1');
    });

    it('shows guests with kind icons', () => {
      expect(named('ct-dns')?.icon).toBe('lxc');
    });

    it('adds nothing orca did not report', () => {
      const plain = toTopology(members.slice(3, 4), null);
      expect(plain.map(s => s.name)).toEqual(['attic']);
    });
  });
});
