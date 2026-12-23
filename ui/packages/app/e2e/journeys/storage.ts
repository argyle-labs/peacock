import type { Health, Ref, Scope } from '../../src/lib/proposed/plan.ts';
import type {
  Attention,
  DiskAction,
  DiskView,
  MountDetail,
  MountEvent,
  MountSource,
  MountSummary,
  ReplicationDetail,
  StorageSystemRow,
} from '../../src/lib/proposed/storage.ts';
import { fail, SYSTEMS, type DesignHandlers, type PlanRegistry } from './plans.ts';

const TB = 1_000_000_000_000;
const GB = 1_000_000_000;

const storageSystems: Ref[] = [
  SYSTEMS.willow,
  SYSTEMS.maple,
  SYSTEMS.frigg,
  SYSTEMS.thor,
  SYSTEMS.baldur,
];

function scopeOf(system: string | null): Scope {
  return {
    system: storageSystems.find(s => s.id === system) ?? null,
    systems: storageSystems,
  };
}

const worst = (healths: Health[]): Health =>
  healths.includes('critical') ? 'critical' : healths.includes('warn') ? 'warn' : 'ok';

function hddActions(spinDown: boolean): DiskAction[] {
  return [
    {
      action: 'smart_test',
      label: 'Run SMART test',
      destructive: false,
      allowed: true,
      reason: null,
    },
    { action: 'identify', label: 'Identify', destructive: false, allowed: true, reason: null },
    {
      action: 'spin_down',
      label: 'Spin down',
      destructive: false,
      allowed: spinDown,
      reason: spinDown ? null : 'Array disks spin down on the Unraid schedule',
    },
  ];
}

function formatAction(inUse: string | null): DiskAction {
  return {
    action: 'format',
    label: 'Format',
    destructive: true,
    allowed: inUse === null,
    reason: inUse,
  };
}

function disk(
  partial: Omit<DiskView, 'smart' | 'actions' | 'headline'> & {
    temp: number;
    pending?: number;
    hours: number;
    actions: DiskAction[];
    headline?: string;
  },
): DiskView {
  const { temp, pending = 0, hours, actions, headline, ...rest } = partial;
  return {
    ...rest,
    headline: headline ?? `${rest.role} · healthy`,
    smart: {
      health: pending > 0 ? 'warn' : 'ok',
      temperatureC: temp,
      reallocated: 0,
      pending,
      powerOnHours: hours,
      lastTest: pending > 0 ? 'Extended test: 8 pending sectors' : 'Short test passed',
      trend: pending > 0 ? 'Pending sectors rose from 0 to 8 this week' : 'Steady',
    },
    actions,
  };
}

function initialDisks(): DiskView[] {
  const willowArray = (n: number, serial: string, pending = 0): DiskView =>
    disk({
      id: `willow-disk${String(n)}`,
      system: SYSTEMS.willow,
      platform: 'unraid',
      device: `sd${String.fromCharCode(98 + n)}`,
      model: 'WDC WD161KFGX',
      serial,
      sizeBytes: 16 * TB,
      media: 'hdd',
      role: `Array disk ${String(n)}`,
      filesystem: 'xfs',
      usedBytes: (9 + n) * TB,
      health: pending > 0 ? 'warn' : 'ok',
      temp: 34 + n,
      pending,
      hours: 21_400,
      uses: [
        { kind: 'pool', name: 'array' },
        { kind: 'share', name: 'media' },
      ],
      actions: [
        ...hddActions(false),
        ...(pending > 0
          ? [
              {
                action: 'replace' as const,
                label: 'Replace',
                destructive: false,
                allowed: true,
                reason: null,
              },
            ]
          : []),
        formatAction('In the Unraid array'),
      ],
      ...(pending > 0 ? { headline: `Array disk ${String(n)} · 8 pending sectors, rising` } : {}),
    });
  return [
    disk({
      id: 'willow-parity',
      system: SYSTEMS.willow,
      platform: 'unraid',
      device: 'sdb',
      model: 'WDC WD181KFGX',
      serial: 'WD-2RG0P1AX',
      sizeBytes: 18 * TB,
      media: 'hdd',
      role: 'Parity',
      filesystem: null,
      usedBytes: null,
      health: 'ok',
      temp: 33,
      hours: 21_400,
      uses: [{ kind: 'pool', name: 'array' }],
      actions: [...hddActions(false), formatAction('Parity for the Unraid array')],
      headline: 'Parity · last check 6 days ago, 0 errors',
    }),
    willowArray(1, 'WD-3HG1K2AB'),
    willowArray(2, 'WD-3HG1K2AC'),
    willowArray(3, 'WD-3HG1K2AD'),
    willowArray(4, 'WD-3HG1K2AE', 8),
    disk({
      id: 'willow-cache',
      system: SYSTEMS.willow,
      platform: 'unraid',
      device: 'nvme0n1',
      model: 'Samsung 990 PRO 2TB',
      serial: 'S7HENJ0W100201',
      sizeBytes: 2 * TB,
      media: 'nvme',
      role: 'Cache pool',
      filesystem: 'btrfs',
      usedBytes: 620 * GB,
      health: 'ok',
      temp: 41,
      hours: 9_200,
      uses: [
        { kind: 'pool', name: 'cache' },
        { kind: 'share', name: 'appdata' },
      ],
      actions: [
        ...hddActions(false).filter(a => a.action !== 'spin_down'),
        formatAction('Holds the cache pool'),
      ],
    }),
    ...['sda', 'sdb', 'sdc', 'sdd'].map((device, i) =>
      disk({
        id: `maple-${device}`,
        system: SYSTEMS.maple,
        platform: 'linux',
        device,
        model: 'Seagate IronWolf Pro 18TB',
        serial: `ZL2${String(4000 + i)}AQ`,
        sizeBytes: 18 * TB,
        media: 'hdd',
        role: 'ZFS pool tank (raidz2)',
        filesystem: 'zfs',
        usedBytes: 11 * TB,
        health: 'ok',
        temp: 36,
        hours: 14_900,
        uses: [
          { kind: 'pool', name: 'tank' },
          { kind: 'share', name: 'media' },
          { kind: 'share', name: 'backups' },
        ],
        actions: [
          ...hddActions(true),
          { action: 'scrub', label: 'Scrub tank', destructive: false, allowed: true, reason: null },
          formatAction('In ZFS pool tank'),
        ],
        headline: 'ZFS pool tank (raidz2) · last scrub 3 days ago, 0 errors',
      }),
    ),
    disk({
      id: 'frigg-nvme0n1',
      system: SYSTEMS.frigg,
      platform: 'proxmox',
      device: 'nvme0n1',
      model: 'WD SN850X 1TB',
      serial: '23401A800117',
      sizeBytes: TB,
      media: 'nvme',
      role: 'ZFS rpool (mirror)',
      filesystem: 'zfs',
      usedBytes: 410 * GB,
      health: 'ok',
      temp: 44,
      hours: 11_100,
      uses: [
        { kind: 'pool', name: 'rpool' },
        { kind: 'guest', name: 'jellyfin (LXC)' },
        { kind: 'guest', name: 'baldur (VM)' },
      ],
      actions: [
        {
          action: 'smart_test',
          label: 'Run SMART test',
          destructive: false,
          allowed: true,
          reason: null,
        },
        { action: 'scrub', label: 'Scrub rpool', destructive: false, allowed: true, reason: null },
        formatAction('Holds ZFS rpool'),
      ],
    }),
    disk({
      id: 'frigg-nvme1n1',
      system: SYSTEMS.frigg,
      platform: 'proxmox',
      device: 'nvme1n1',
      model: 'Samsung 990 PRO 2TB',
      serial: 'S7HENJ0W200417',
      sizeBytes: 2 * TB,
      media: 'nvme',
      role: 'Unassigned',
      filesystem: null,
      usedBytes: null,
      health: 'ok',
      temp: 38,
      hours: 12,
      uses: [],
      actions: [
        {
          action: 'smart_test',
          label: 'Run SMART test',
          destructive: false,
          allowed: true,
          reason: null,
        },
        { action: 'identify', label: 'Identify', destructive: false, allowed: true, reason: null },
        {
          action: 'add_to_pool',
          label: 'Add to a pool',
          destructive: false,
          allowed: true,
          reason: null,
        },
        formatAction(null),
      ],
      headline: 'Unassigned · new disk, ready to use',
    }),
    disk({
      id: 'thor-sda',
      system: SYSTEMS.thor,
      platform: 'proxmox',
      device: 'sda',
      model: 'Crucial MX500 2TB',
      serial: '2219E5F1A0C2',
      sizeBytes: 2 * TB,
      media: 'ssd',
      role: 'LVM-thin pool data',
      filesystem: 'lvm-thin',
      usedBytes: 1_300 * GB,
      health: 'ok',
      temp: 31,
      hours: 30_200,
      uses: [{ kind: 'pool', name: 'data' }],
      actions: [
        {
          action: 'smart_test',
          label: 'Run SMART test',
          destructive: false,
          allowed: true,
          reason: null,
        },
        formatAction('Holds LVM-thin pool data'),
      ],
    }),
    disk({
      id: 'baldur-vda',
      system: SYSTEMS.baldur,
      platform: 'linux',
      device: 'vda',
      model: 'QEMU virtual disk',
      serial: 'vm-102-disk-0',
      sizeBytes: 256 * GB,
      media: 'ssd',
      role: 'Root filesystem',
      filesystem: 'ext4',
      usedBytes: 141 * GB,
      health: 'ok',
      temp: 0,
      hours: 0,
      uses: [{ kind: 'mount', name: '/' }],
      actions: [formatAction('Holds the root filesystem')],
      headline: 'Root filesystem · virtual disk on frigg rpool',
    }),
  ];
}

const minutes = 60_000;

interface StorageState {
  disks: DiskView[];
  mounts: MountDetail[];
  replication: ReplicationDetail[];
}

function source(
  id: string,
  rank: number,
  server: Ref,
  address: string,
  path: string,
  state: MountSource['state'],
  latencyMs: number | null,
  replication: string | null,
): MountSource {
  return { id, rank, server, address, path, state, latencyMs, replication };
}

function initialMounts(now: number): MountDetail[] {
  const failover: MountEvent = {
    id: 'ev-1',
    atMs: now - 180 * minutes,
    kind: 'failover',
    title: 'Failed over from willow to maple',
    reason: 'willow stopped answering NFS for 2 checks while it rebooted for an update',
  };
  const pending: MountEvent = {
    id: 'ev-2',
    atMs: now - 150 * minutes,
    kind: 'failback_pending',
    title: 'Failback to willow waits for idle',
    reason: 'willow answers again; jellyfin holds 3 open files and the policy is safe',
  };
  const mediaSources = (active: 'willow' | 'maple'): MountSource[] => [
    source(
      'src-willow-media',
      1,
      SYSTEMS.willow,
      '192.0.2.20',
      '/mnt/user/media',
      active === 'willow' ? 'active' : 'standby',
      1.8,
      'Syncthing with maple',
    ),
    source(
      'src-maple-media',
      2,
      SYSTEMS.maple,
      '192.0.2.21',
      '/tank/media',
      active === 'maple' ? 'active' : 'standby',
      2.4,
      'Syncthing with willow',
    ),
  ];
  return [
    {
      id: 'mount-media-frigg',
      name: 'media',
      share: { id: 'share-media', name: 'media' },
      host: SYSTEMS.frigg,
      target: '/mnt/media',
      protocol: 'nfs4',
      health: 'ok',
      overall: 'ok',
      headline: 'On maple (rank 2) since 3 hours ago · failback to willow waits for idle',
      sources: mediaSources('maple'),
      contexts: [
        {
          kind: 'host',
          name: 'frigg',
          effective: 'mnt-media.mount · 192.0.2.21:/tank/media → /mnt/media',
          live: true,
          detail: 'nfs4 hard,timeo=600',
        },
        {
          kind: 'lxc',
          name: 'jellyfin',
          effective: 'mp0 /mnt/media → /media',
          live: true,
          detail: 'Bind mount from the host mount',
        },
      ],
      policy: { failover: true, returnToPrimary: true, aggression: 'safe' },
      lastEvent: pending,
      options: 'hard,timeo=600,retrans=2',
      credentialRef: null,
      placements: 2,
      events: [
        pending,
        failover,
        {
          id: 'ev-0',
          atMs: now - 3 * 24 * 60 * minutes,
          kind: 'reordered',
          title: 'Ranked willow first',
          reason: 'operator ranked willow 1 and maple 2 for share media',
        },
      ],
      suggestions: [],
      contextOptions: [
        { kind: 'lxc', name: 'audiobookshelf', path: '/media' },
        { kind: 'vm', name: 'baldur', path: '/mnt/media' },
        { kind: 'docker', name: 'tdarr', path: '/data' },
      ],
    },
    {
      id: 'mount-media-baldur',
      name: 'media',
      share: { id: 'share-media', name: 'media' },
      host: SYSTEMS.baldur,
      target: '/mnt/media',
      protocol: 'nfs4',
      health: 'ok',
      overall: 'ok',
      headline: 'On willow (rank 1)',
      sources: mediaSources('willow'),
      contexts: [
        {
          kind: 'host',
          name: 'baldur',
          effective: 'mnt-media.mount · 192.0.2.20:/mnt/user/media → /mnt/media',
          live: true,
          detail: 'nfs4 hard,timeo=600',
        },
        {
          kind: 'docker',
          name: 'plex',
          effective: '/mnt/media → /data',
          live: true,
          detail: 'Bind from the host mount',
        },
        {
          kind: 'docker',
          name: 'sonarr',
          effective: '/mnt/media/tv → /tv',
          live: true,
          detail: 'Bind from the host mount',
        },
      ],
      policy: { failover: true, returnToPrimary: true, aggression: 'safe' },
      lastEvent: null,
      options: 'hard,timeo=600,retrans=2',
      credentialRef: null,
      placements: 2,
      events: [],
      suggestions: [],
      contextOptions: [{ kind: 'docker', name: 'radarr', path: '/movies' }],
    },
    {
      id: 'mount-books-baldur',
      name: 'books',
      share: { id: 'share-books', name: 'books' },
      host: SYSTEMS.baldur,
      target: '/mnt/books',
      protocol: 'smb3',
      health: 'write_denied',
      overall: 'ok',
      headline: 'Readable · writes denied: the share owner changed to root on willow',
      sources: [
        source(
          'src-willow-books',
          1,
          SYSTEMS.willow,
          '192.0.2.20',
          '/books',
          'active',
          2.1,
          'Syncthing with maple',
        ),
      ],
      contexts: [
        {
          kind: 'host',
          name: 'baldur',
          effective: 'mnt-books.mount · //192.0.2.20/books → /mnt/books',
          live: true,
          detail: 'smb3 credentials from secret:smb.books',
        },
        {
          kind: 'docker',
          name: 'calibre-web',
          effective: '/mnt/books → /books',
          live: true,
          detail: 'Bind from the host mount',
        },
      ],
      policy: { failover: true, returnToPrimary: true, aggression: 'safe' },
      lastEvent: {
        id: 'ev-3',
        atMs: now - 40 * minutes,
        kind: 'write_denied',
        title: 'Writes denied on books',
        reason: 'owner of /mnt/user/books is root:root on willow; repair permissions on willow',
      },
      options: 'vers=3.1.1,seal',
      credentialRef: 'secret:smb.books',
      placements: 1,
      events: [
        {
          id: 'ev-3',
          atMs: now - 40 * minutes,
          kind: 'write_denied',
          title: 'Writes denied on books',
          reason: 'owner of /mnt/user/books is root:root on willow; repair permissions on willow',
        },
      ],
      suggestions: [
        {
          server: SYSTEMS.maple,
          address: '192.0.2.21',
          path: '/books',
          reason: 'maple exports books over SMB and replicates it with willow',
        },
      ],
      contextOptions: [{ kind: 'docker', name: 'kavita', path: '/books' }],
    },
    {
      id: 'mount-backups-thor',
      name: 'backups',
      share: { id: 'share-backups', name: 'backups' },
      host: SYSTEMS.thor,
      target: '/mnt/backups',
      protocol: 'nfs4',
      health: 'ok',
      overall: 'ok',
      headline: 'On maple (rank 1)',
      sources: [
        source(
          'src-maple-backups',
          1,
          SYSTEMS.maple,
          '192.0.2.21',
          '/tank/backups',
          'active',
          2.0,
          'rsync to willow nightly',
        ),
      ],
      contexts: [
        {
          kind: 'host',
          name: 'thor',
          effective: 'Proxmox storage backups · 192.0.2.21:/tank/backups',
          live: true,
          detail: 'vzdump target',
        },
      ],
      policy: { failover: false, returnToPrimary: false, aggression: 'safe' },
      lastEvent: null,
      options: 'hard',
      credentialRef: null,
      placements: 1,
      events: [],
      suggestions: [
        {
          server: SYSTEMS.willow,
          address: '192.0.2.20',
          path: '/mnt/user/backups',
          reason: 'willow holds a nightly copy of backups',
        },
      ],
      contextOptions: [],
    },
  ];
}

function initialReplication(now: number): ReplicationDetail[] {
  return [
    {
      id: 'rep-media',
      name: 'media',
      engine: 'syncthing',
      mode: 'two_way',
      a: { system: SYSTEMS.willow, share: 'media', role: 'active' },
      b: { system: SYSTEMS.maple, share: 'media', role: 'standby' },
      state: 'behind',
      headline: 'maple is 1,204 files (38 GB) behind · syncing at 110 MB/s',
      behindFiles: 1204,
      behindBytes: 38 * GB,
      lastSyncMs: now - 12 * minutes,
      throughputBps: 110_000_000,
      conflicts: 0,
      deletesOnTarget: false,
      lastVerify: {
        atMs: now - 2 * 24 * 60 * minutes,
        match: true,
        files: 48_210,
        mismatches: 0,
        detail: 'Checksums match on 48,210 files',
      },
      mountsServed: 2,
      conflictList: [],
      runs: [
        { atMs: now - 12 * minutes, result: 'Synced', files: 310, bytes: 9 * GB },
        { atMs: now - 72 * minutes, result: 'Synced', files: 92, bytes: 2 * GB },
      ],
    },
    {
      id: 'rep-books',
      name: 'books',
      engine: 'syncthing',
      mode: 'two_way',
      a: { system: SYSTEMS.willow, share: 'books', role: 'active' },
      b: { system: SYSTEMS.maple, share: 'books', role: 'standby' },
      state: 'conflicts',
      headline: '3 conflicts · both sides changed the same files',
      behindFiles: 0,
      behindBytes: 0,
      lastSyncMs: now - 5 * minutes,
      throughputBps: null,
      conflicts: 3,
      deletesOnTarget: false,
      lastVerify: null,
      mountsServed: 1,
      conflictList: [
        {
          id: 'c-1',
          path: 'Pratchett/Guards! Guards!/metadata.opf',
          aSize: 4_812,
          bSize: 4_790,
          aModifiedMs: now - 30 * minutes,
          bModifiedMs: now - 28 * minutes,
        },
        {
          id: 'c-2',
          path: 'Le Guin/The Dispossessed/cover.jpg',
          aSize: 412_000,
          bSize: 389_000,
          aModifiedMs: now - 3 * 60 * minutes,
          bModifiedMs: now - 2 * 60 * minutes,
        },
        {
          id: 'c-3',
          path: 'metadata.db',
          aSize: 28_400_000,
          bSize: 28_350_000,
          aModifiedMs: now - 6 * minutes,
          bModifiedMs: now - 7 * minutes,
        },
      ],
      runs: [
        {
          atMs: now - 5 * minutes,
          result: 'Synced with 3 conflicts',
          files: 14,
          bytes: 30_000_000,
        },
      ],
    },
    {
      id: 'rep-backups',
      name: 'backups',
      engine: 'rsync',
      mode: 'one_way',
      a: { system: SYSTEMS.maple, share: 'backups', role: 'active' },
      b: { system: SYSTEMS.willow, share: 'backups', role: 'standby' },
      state: 'in_sync',
      headline: 'In sync · nightly at 03:00, last run 9 hours ago',
      behindFiles: 0,
      behindBytes: 0,
      lastSyncMs: now - 9 * 60 * minutes,
      throughputBps: null,
      conflicts: 0,
      deletesOnTarget: false,
      lastVerify: {
        atMs: now - 9 * 60 * minutes,
        match: true,
        files: 1_380,
        mismatches: 0,
        detail: 'Checksums match on 1,380 files',
      },
      mountsServed: 1,
      conflictList: [],
      runs: [{ atMs: now - 9 * 60 * minutes, result: 'Synced', files: 41, bytes: 220 * GB }],
    },
  ];
}

const inScope = (system: string | null, ...ids: string[]) =>
  system === null || ids.includes(system);

const replicationHealth = (r: ReplicationDetail): Health =>
  r.state === 'in_sync' ? 'ok' : r.state === 'error' ? 'critical' : 'warn';

const mountHealth = (m: MountSummary): Health =>
  m.health === 'ok'
    ? m.sources.some(s => s.state === 'active' && s.rank > 1)
      ? 'warn'
      : 'ok'
    : m.health === 'write_denied'
      ? 'warn'
      : 'critical';

const summaryOf = (m: MountDetail): MountSummary => ({
  id: m.id,
  name: m.name,
  share: m.share,
  host: m.host,
  target: m.target,
  protocol: m.protocol,
  health: m.health,
  overall: mountHealth(m),
  headline: m.headline,
  sources: m.sources,
  contexts: m.contexts,
  policy: m.policy,
  lastEvent: m.lastEvent,
});

export function storageHandlers(plans: PlanRegistry, clock: () => Date): DesignHandlers {
  const now = () => clock().getTime();
  const state: StorageState = {
    disks: initialDisks(),
    mounts: initialMounts(now()),
    replication: initialReplication(now()),
  };
  const missing = (what: string) => fail(404, 'not_found', `${what} is not in this fleet`);

  const systemRow = (system: Ref, platform: StorageSystemRow['platform']): StorageSystemRow => {
    const disks = state.disks.filter(d => d.system.id === system.id);
    const mounts = state.mounts.filter(m => m.host.id === system.id);
    const reps = state.replication.filter(
      r => r.a.system.id === system.id || r.b.system.id === system.id,
    );
    const health = worst([
      ...disks.map(d => d.health),
      ...mounts.map(mountHealth),
      ...reps.map(replicationHealth),
    ]);
    const used = disks.reduce((sum, d) => sum + (d.usedBytes ?? 0), 0);
    const total = disks.reduce((sum, d) => sum + d.sizeBytes, 0);
    const warnDisk = disks.find(d => d.health !== 'ok');
    const warnMount = mounts.find(m => mountHealth(m) !== 'ok');
    return {
      system,
      platform,
      health,
      usedBytes: used,
      totalBytes: total,
      disks: disks.length,
      mounts: mounts.length,
      replication: reps.length
        ? `${String(reps.length)} with ${reps[0]?.b.system.id === system.id ? reps[0].a.system.name : (reps[0]?.b.system.name ?? '')}`
        : null,
      headline: warnDisk
        ? `${warnDisk.device}: ${warnDisk.headline}`
        : warnMount
          ? `${warnMount.target}: ${warnMount.headline}`
          : 'Healthy',
    };
  };

  const attentionFor = (system: string | null): Attention[] => {
    const items: Attention[] = [];
    for (const d of state.disks)
      if (d.health !== 'ok' && inScope(system, d.system.id))
        items.push({
          id: `a-${d.id}`,
          health: d.health,
          title: `${d.system.name} ${d.device}: 8 pending sectors`,
          detail: d.smart.trend,
          target: { kind: 'disks', id: d.system.id },
          action: 'Replace',
        });
    for (const m of state.mounts)
      if (mountHealth(m) !== 'ok' && inScope(system, m.host.id))
        items.push({
          id: `a-${m.id}`,
          health: mountHealth(m),
          title: `${m.name} on ${m.host.name}`,
          detail: m.headline,
          target: { kind: 'mount', id: m.id },
          action: m.health === 'write_denied' ? 'Repair permissions' : 'Open mount',
        });
    for (const r of state.replication)
      if (r.state === 'conflicts' && inScope(system, r.a.system.id, r.b.system.id))
        items.push({
          id: `a-${r.id}`,
          health: 'warn',
          title: `${r.name}: ${String(r.conflicts)} conflicts`,
          detail: `${r.a.system.name} ↔ ${r.b.system.name}`,
          target: { kind: 'replication', id: r.id },
          action: 'Resolve',
        });
    return items;
  };

  const platformOf: Record<string, StorageSystemRow['platform']> = {
    [SYSTEMS.willow.id]: 'unraid',
    [SYSTEMS.maple.id]: 'linux',
    [SYSTEMS.frigg.id]: 'proxmox',
    [SYSTEMS.thor.id]: 'proxmox',
    [SYSTEMS.baldur.id]: 'linux',
  };

  return {
    'storage.overview'({ system }) {
      const rows = storageSystems
        .filter(s => inScope(system, s.id))
        .map(s => systemRow(s, platformOf[s.id] ?? 'linux'));
      const disks = state.disks.filter(d => inScope(system, d.system.id));
      const mounts = state.mounts.filter(m => inScope(system, m.host.id));
      const reps = state.replication.filter(r => inScope(system, r.a.system.id, r.b.system.id));
      const attention = attentionFor(system);
      const used = rows.reduce((sum, r) => sum + r.usedBytes, 0);
      const total = rows.reduce((sum, r) => sum + r.totalBytes, 0);
      const health = worst(attention.map(a => a.health));
      const conflicts = reps.reduce((sum, r) => sum + r.conflicts, 0);
      const fmt = (bytes: number) => `${(bytes / TB).toFixed(1)} TB`;
      return {
        scope: scopeOf(system),
        health,
        headline: attention.length
          ? `${String(attention.length)} need attention`
          : 'All storage is healthy',
        tiles: [
          { label: 'Capacity', value: `${fmt(used)} of ${fmt(total)}`, health: 'ok', target: null },
          {
            label: 'Disks',
            value: `${String(disks.length)} · ${String(disks.filter(d => d.health !== 'ok').length)} warning`,
            health: worst(disks.map(d => d.health)),
            target: { kind: 'disks', id: system },
          },
          {
            label: 'Mounts',
            value: `${String(mounts.length)} · ${String(mounts.filter(m => mountHealth(m) !== 'ok').length)} need attention`,
            health: worst(mounts.map(mountHealth)),
            target: { kind: 'mounts', id: system },
          },
          {
            label: 'Replication',
            value: `${String(reps.length)} pairs · ${String(conflicts)} conflicts`,
            health: worst(reps.map(replicationHealth)),
            target: { kind: 'replication', id: null },
          },
        ],
        attention,
        systems: rows,
        flows: [
          {
            disk: 'willow array (5 disks + parity)',
            share: 'media',
            mount: 'frigg /mnt/media',
            consumers: ['jellyfin (LXC)'],
          },
          {
            disk: 'maple tank (raidz2)',
            share: 'media (replica)',
            mount: 'baldur /mnt/media',
            consumers: ['plex (Docker)', 'sonarr (Docker)'],
          },
          {
            disk: 'willow array',
            share: 'books',
            mount: 'baldur /mnt/books',
            consumers: ['calibre-web (Docker)'],
          },
        ].filter(() => system === null || rows.length > 0),
      };
    },
    'storage.disk.list'({ system }) {
      const disks = state.disks.filter(d => inScope(system, d.system.id));
      const warn = disks.filter(d => d.health !== 'ok');
      return {
        scope: scopeOf(system),
        health: worst(disks.map(d => d.health)),
        headline: warn.length
          ? `${String(disks.length)} disks · ${String(warn.length)} warning`
          : `${String(disks.length)} disks · all healthy`,
        disks,
      };
    },
    'storage.disk.plan'({ diskId, action }) {
      const d = state.disks.find(x => x.id === diskId);
      if (!d) return missing('disk');
      const allowed = d.actions.find(a => a.action === action);
      if (!allowed?.allowed)
        return fail(
          409,
          'action_refused',
          allowed?.reason ?? 'This disk does not offer that action',
        );
      const where = `${d.system.name}/${d.device}`;
      if (action === 'format')
        return plans.add(
          {
            title: `Format ${d.device} on ${d.system.name}`,
            risk: 'destructive',
            role: 'admin',
            steps: [
              {
                target: where,
                provider: d.platform,
                change: 'remove',
                summary: `Erase every partition and signature on ${d.device} (${d.model}, serial ${d.serial})`,
                before: 'Blank disk',
                after: 'Erased',
              },
              {
                target: where,
                provider: d.platform,
                change: 'add',
                summary: 'Write a GPT partition table with one partition',
                before: null,
                after: 'GPT · 1 partition',
              },
              {
                target: where,
                provider: d.platform,
                change: 'add',
                summary: 'Create an ext4 filesystem labelled scratch',
                before: null,
                after: 'ext4 scratch',
              },
              {
                target: d.system.name,
                provider: 'proxmox',
                change: 'add',
                summary: 'Add Proxmox directory storage scratch at /mnt/pve/scratch',
                before: null,
                after: 'storage scratch',
              },
            ],
            refusals: [],
            confirmation: { kind: 'typed', phrase: where },
            rollback: null,
          },
          () => {
            d.filesystem = 'ext4';
            d.role = 'Proxmox directory storage scratch';
            d.usedBytes = 0;
            d.headline = 'Proxmox directory storage scratch · empty';
            d.uses = [{ kind: 'pool', name: 'scratch' }];
            d.actions = d.actions.map(a =>
              a.action === 'format'
                ? { ...a, allowed: false, reason: 'Holds directory storage scratch' }
                : a.action === 'add_to_pool'
                  ? { ...a, allowed: false, reason: 'Holds directory storage scratch' }
                  : a,
            );
            return `Formatted ${d.device} on ${d.system.name} as ext4 and added storage scratch`;
          },
        );
      return plans.add(
        {
          title: `${allowed.label} on ${where}`,
          risk: 'low',
          role: 'operator',
          steps: [
            {
              target: where,
              provider: d.platform,
              change: 'change',
              summary: allowed.label,
              before: null,
              after: null,
            },
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: null,
        },
        () => `${allowed.label} started on ${where}`,
      );
    },
    'storage.mount.summary'({ system }) {
      const mounts = state.mounts.filter(m => inScope(system, m.host.id)).map(summaryOf);
      const attention = mounts.filter(m => mountHealth(m) !== 'ok');
      return {
        scope: scopeOf(system),
        health: worst(mounts.map(mountHealth)),
        headline: attention.length
          ? `${String(mounts.length)} mounts · ${String(attention.length)} need attention`
          : `${String(mounts.length)} mounts · all on their first-ranked source`,
        mounts,
      };
    },
    'storage.mount.view'({ mountId }) {
      const m = state.mounts.find(x => x.id === mountId);
      return m ? { ...m, overall: mountHealth(m) } : missing('mount');
    },
    'storage.mount.rank'({ mountId, order }) {
      const m = state.mounts.find(x => x.id === mountId);
      if (!m) return missing('mount');
      const ids = m.sources.map(s => s.id);
      if (order.length !== ids.length || !order.every(id => ids.includes(id)))
        return fail(
          422,
          'invalid_order',
          'The order must list every source of the share once',
          'order',
        );
      const placements = state.mounts.filter(x => x.share.id === m.share.id);
      const ranked = order.map((id, i) => {
        const s = m.sources.find(x => x.id === id);
        return { name: s?.server.name ?? id, rank: i + 1, before: s?.rank ?? 0 };
      });
      return plans.add(
        {
          title: `Rank the sources of share ${m.share.name}`,
          risk: 'medium',
          role: 'operator',
          steps: [
            ...ranked
              .filter(r => r.rank !== r.before)
              .map(r => ({
                target: `share ${m.share.name}`,
                provider: 'orca',
                change: 'change' as const,
                summary: `${r.name} becomes rank ${String(r.rank)}`,
                before: `rank ${String(r.before)}`,
                after: `rank ${String(r.rank)}`,
              })),
            ...placements.map(p => ({
              target: `${p.host.name} ${p.target}`,
              provider: 'orca',
              change: 'change' as const,
              summary:
                p.policy.aggression === 'safe'
                  ? 'Remounts from the new first source when the mount is idle'
                  : 'Remounts from the new first source now',
              before: p.sources.find(s => s.state === 'active')?.server.name ?? null,
              after: ranked[0]?.name ?? null,
            })),
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: 'Rank the sources back in their previous order',
        },
        () => {
          for (const p of placements) {
            p.sources = order
              .map((id, i) => {
                const s = p.sources.find(x => x.id === id);
                return s ? { ...s, rank: i + 1 } : null;
              })
              .filter((s): s is MountSource => s !== null);
            const event: MountEvent = {
              id: `ev-rank-${String(now())}`,
              atMs: now(),
              kind: 'reordered',
              title: `Ranked ${ranked.map(r => r.name).join(', ')}`,
              reason: `operator ranked the sources of share ${m.share.name}`,
            };
            p.events = [event, ...p.events];
            p.lastEvent = event;
          }
          return `Ranked ${ranked.map(r => r.name).join(' then ')} for share ${m.share.name} on ${String(placements.length)} mounts`;
        },
      );
    },
    'storage.mount.failover'({ mountId, sourceId }) {
      const m = state.mounts.find(x => x.id === mountId);
      const s = m?.sources.find(x => x.id === sourceId);
      if (!m || !s) return missing('source');
      return plans.add(
        {
          title: `Fail over ${m.target} on ${m.host.name} to ${s.server.name}`,
          risk: 'high',
          role: 'operator',
          steps: [
            {
              target: `${m.host.name} ${m.target}`,
              provider: 'orca',
              change: 'change',
              summary: `Drain lazily for 15 s, then mount from ${s.server.name}`,
              before: m.sources.find(x => x.state === 'active')?.server.name ?? null,
              after: s.server.name,
            },
            ...m.contexts
              .filter(c => c.kind !== 'host')
              .map(c => ({
                target: c.name,
                provider: c.kind === 'lxc' ? 'proxmox' : 'docker',
                change: 'keep' as const,
                summary: 'Keeps its bind; sees the new source after the remount',
                before: null,
                after: null,
              })),
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: 'Fail back to the first-ranked source',
        },
        () => {
          m.sources = m.sources.map(x => ({
            ...x,
            state: x.id === sourceId ? 'active' : 'standby',
          }));
          const event: MountEvent = {
            id: `ev-fo-${String(now())}`,
            atMs: now(),
            kind: s.rank === 1 ? 'failback' : 'failover',
            title: `${s.rank === 1 ? 'Failed back' : 'Failed over'} to ${s.server.name}`,
            reason: 'operator chose the source',
          };
          m.events = [event, ...m.events];
          m.lastEvent = event;
          m.headline = `On ${s.server.name} (rank ${String(s.rank)})`;
          return `${m.target} on ${m.host.name} is mounted from ${s.server.name}`;
        },
      );
    },
    'storage.mount.probe'({ mountId, sourceId }) {
      const m = state.mounts.find(x => x.id === mountId);
      const s = m?.sources.find(x => x.id === sourceId);
      if (!m || !s) return missing('source');
      const write = m.health !== 'write_denied';
      return {
        sourceId,
        reachable: true,
        read: true,
        write,
        latencyMs: s.latencyMs,
        detail: write
          ? `${s.server.name} answers in ${String(s.latencyMs ?? 0)} ms · read and write work`
          : `${s.server.name} answers · reads work · writes are denied (owner root:root)`,
      };
    },
    'storage.mount.context.plan'({ mountId, kind, name, path }) {
      const m = state.mounts.find(x => x.id === mountId);
      if (!m) return missing('mount');
      if (!path.startsWith('/'))
        return fail(422, 'invalid_path', 'The path inside the context must be absolute', 'path');
      const how: Record<typeof kind, { provider: string; summary: string; effective: string }> = {
        host: { provider: 'systemd', summary: `Mount ${m.share.name} at ${path}`, effective: path },
        lxc: {
          provider: 'proxmox',
          summary: `Add mount point ${m.target} → ${path} to LXC ${name}`,
          effective: `mp1 ${m.target} → ${path}`,
        },
        docker: {
          provider: 'docker',
          summary: `Bind ${m.target} → ${path} into container ${name} and recreate it`,
          effective: `${m.target} → ${path}`,
        },
        vm: {
          provider: 'guest agent',
          summary: `Mount ${m.share.name} inside VM ${name} at ${path} through the guest agent`,
          effective: `guest mount ${path}`,
        },
      };
      const chosen = how[kind];
      return plans.add(
        {
          title: `Use ${m.name} in ${kind === 'lxc' ? 'LXC' : kind === 'vm' ? 'VM' : kind === 'docker' ? 'Docker' : 'host'} ${name}`,
          risk: kind === 'docker' ? 'medium' : 'low',
          role: 'operator',
          steps: [
            {
              target: name,
              provider: chosen.provider,
              change: 'add',
              summary: chosen.summary,
              before: null,
              after: chosen.effective,
            },
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: `Remove the mount from ${name}`,
        },
        () => {
          m.contexts = [
            ...m.contexts,
            { kind, name, effective: chosen.effective, live: true, detail: `Added by operator` },
          ];
          m.contextOptions = m.contextOptions.filter(o => o.name !== name);
          return `${m.name} is mounted in ${name} at ${path}`;
        },
      );
    },
    'storage.mount.repair'({ mountId }) {
      const m = state.mounts.find(x => x.id === mountId);
      if (!m) return missing('mount');
      if (m.health !== 'write_denied')
        return fail(409, 'nothing_to_repair', `${m.name} on ${m.host.name} can write`);
      const server = m.sources.find(s => s.state === 'active')?.server.name ?? 'the server';
      return plans.add(
        {
          title: `Repair permissions on ${m.share.name}`,
          risk: 'medium',
          role: 'admin',
          steps: [
            {
              target: `${server} /mnt/user/${m.share.name}`,
              provider: 'storage',
              change: 'change',
              summary: 'Owner and mode, recursively',
              before: 'root:root 0755',
              after: 'nobody:users 0775',
            },
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: 'Restore root:root 0755',
        },
        () => {
          m.health = 'ok';
          m.headline = `On ${server} (rank 1)`;
          const event: MountEvent = {
            id: `ev-repair-${String(now())}`,
            atMs: now(),
            kind: 'repaired',
            title: `Repaired permissions on ${m.share.name}`,
            reason: `owner set to nobody:users 0775 on ${server}`,
          };
          m.events = [event, ...m.events];
          m.lastEvent = event;
          return `${m.name} on ${m.host.name} can write again`;
        },
      );
    },
    'storage.replication.summary'({ system }) {
      const pairs = state.replication.filter(r => inScope(system, r.a.system.id, r.b.system.id));
      const attention = pairs.filter(r => r.state !== 'in_sync');
      return {
        scope: scopeOf(system),
        health: worst(pairs.map(replicationHealth)),
        headline: attention.length
          ? `${String(pairs.length)} pairs · ${String(attention.length)} need attention`
          : `${String(pairs.length)} pairs · all in sync`,
        pairs,
      };
    },
    'storage.replication.view'({ id }) {
      return state.replication.find(r => r.id === id) ?? missing('replication');
    },
    'storage.replication.verify'({ id }) {
      const r = state.replication.find(x => x.id === id);
      if (!r) return missing('replication');
      r.lastVerify = {
        atMs: now(),
        match: r.behindFiles === 0,
        files: r.id === 'rep-media' ? 48_210 : 1_380,
        mismatches: r.behindFiles,
        detail:
          r.behindFiles === 0
            ? 'Checksums match on every file'
            : `Checksums match on 47,006 files · 1,204 files are still syncing to ${r.b.system.name}`,
      };
      return r;
    },
    'storage.replication.promote'({ id }) {
      const r = state.replication.find(x => x.id === id);
      if (!r) return missing('replication');
      const placements = state.mounts.filter(m => m.share.name === r.name);
      return plans.add(
        {
          title: `Promote ${r.b.system.name} to active for ${r.name}`,
          risk: 'high',
          role: 'admin',
          steps: [
            {
              target: `${r.name} ${r.a.system.name} ↔ ${r.b.system.name}`,
              provider: r.engine,
              change: 'keep',
              summary:
                r.behindFiles > 0
                  ? `Waits until ${r.b.system.name} has synced the last ${r.behindFiles.toLocaleString('en-US')} files`
                  : `${r.b.system.name} is in sync`,
              before: null,
              after: null,
            },
            {
              target: `share ${r.name}`,
              provider: 'orca',
              change: 'change',
              summary: `${r.b.system.name} becomes rank 1, ${r.a.system.name} rank 2`,
              before: `${r.a.system.name} first`,
              after: `${r.b.system.name} first`,
            },
            ...placements.map(p => ({
              target: `${p.host.name} ${p.target}`,
              provider: 'orca',
              change: 'change' as const,
              summary: `Remounts from ${r.b.system.name} when idle`,
              before: p.sources.find(s => s.state === 'active')?.server.name ?? null,
              after: r.b.system.name,
            })),
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: `Promote ${r.a.system.name} back to active`,
        },
        () => {
          const { a, b } = r;
          r.a = { ...b, role: 'active' };
          r.b = { ...a, role: 'standby' };
          r.state = 'in_sync';
          r.behindFiles = 0;
          r.behindBytes = 0;
          r.headline = `In sync · ${r.a.system.name} is active`;
          for (const p of placements) {
            p.sources = [...p.sources]
              .sort((x, y) =>
                x.server.id === r.a.system.id ? -1 : y.server.id === r.a.system.id ? 1 : 0,
              )
              .map((s, i) => ({ ...s, rank: i + 1, state: i === 0 ? 'active' : 'standby' }));
            const event: MountEvent = {
              id: `ev-promote-${p.id}`,
              atMs: now(),
              kind: 'reordered',
              title: `${r.a.system.name} promoted to rank 1`,
              reason: `replication ${r.name} promoted ${r.a.system.name}`,
            };
            p.events = [event, ...p.events];
            p.lastEvent = event;
            p.headline = `On ${r.a.system.name} (rank 1)`;
          }
          return `${r.a.system.name} is active for ${r.name}; ${String(placements.length)} mounts follow it`;
        },
      );
    },
    'storage.replication.conflict.resolve'({ id, conflictId, keep }) {
      const r = state.replication.find(x => x.id === id);
      if (!r) return missing('replication');
      if (!r.conflictList.some(c => c.id === conflictId)) return missing('conflict');
      r.conflictList = r.conflictList.filter(c => c.id !== conflictId);
      r.conflicts = r.conflictList.length;
      r.runs = [
        {
          atMs: now(),
          result: `Kept ${keep === 'both' ? 'both copies' : keep === 'a' ? r.a.system.name : r.b.system.name}`,
          files: 1,
          bytes: 0,
        },
        ...r.runs,
      ];
      if (r.conflicts === 0) {
        r.state = 'in_sync';
        r.headline = 'In sync · conflicts resolved';
      } else {
        r.headline = `${String(r.conflicts)} conflicts · both sides changed the same files`;
      }
      return r;
    },
  };
}
