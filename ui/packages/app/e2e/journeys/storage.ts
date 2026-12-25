import type { MountHealth } from '../../src/lib/client/types.gen.ts';
import type {
  AllowedAction,
  Attention,
  Fact,
  HealthLevel,
  LogView,
  Ref,
  RemediationView,
  Target,
  Text,
  Uuid,
  Status,
} from '../../src/lib/proposed/plan.ts';
import type {
  DeletePolicy,
  DiskView,
  EngineCapability,
  MountDetail,
  MountEvent,
  MountSummary,
  PathRoot,
  ReplicationConflict,
  ReplicationDirection,
  ReplicationEditor,
  ReplicationEngine,
  ReplicationPair,
  ReplicationSpec,
  StorageSystemRow,
} from '../../src/lib/proposed/storage.ts';
import {
  display,
  addr,
  bool,
  createAction,
  deleteAction,
  editAction,
  fail,
  field,
  option,
  ref,
  SYSTEMS,
  t,
  text,
  needAttention,
  txt,
  uid,
  type ActionRegistry,
  type ChangeDraft,
  type DesignHandlers,
  type PlanRegistry,
} from './plans.ts';

const TB = 1_000_000_000_000;
const GB = 1_000_000_000;
const MINUTE = 60_000;

const storageSystems: Ref[] = [
  SYSTEMS.willow,
  SYSTEMS.maple,
  SYSTEMS.frigg,
  SYSTEMS.thor,
  SYSTEMS.baldur,
];

type StoragePlatform = 'unraid' | 'proxmox' | 'linux';
type DiskMedia = 'hdd' | 'ssd' | 'nvme';
type ContextKind = 'host' | 'lxc' | 'docker' | 'vm';
type SourceKind = 'active' | 'standby' | 'down' | 'disabled';
type ReplicationState =
  'in_sync' | 'syncing' | 'behind' | 'stalled' | 'paused' | 'error' | 'conflicts';
type EventKind =
  | 'failover'
  | 'failback'
  | 'failback_pending'
  | 'remount'
  | 'write_denied'
  | 'repaired'
  | 'reordered';

interface EventState extends Omit<MountEvent, 'status'> {
  kind: EventKind;
}

const PLATFORMS: Record<StoragePlatform, string> = {
  unraid: 'Unraid',
  proxmox: 'Proxmox',
  linux: 'Linux',
};
const MEDIA: Record<DiskMedia, string> = { hdd: 'HDD', ssd: 'SSD', nvme: 'NVMe' };
const CONTEXTS: Record<ContextKind, string> = {
  host: 'Host',
  lxc: 'LXC',
  docker: 'Docker',
  vm: 'VM',
};
const SOURCES: Record<SourceKind, Status> = {
  active: { label: 'active', tone: 'success' },
  standby: { label: 'standby', tone: 'neutral' },
  down: { label: 'down', tone: 'error' },
  disabled: { label: 'disabled', tone: 'neutral' },
};
const MOUNT_HEALTH: Record<MountHealth, Status> = {
  ok: { label: 'mounted', tone: 'success' },
  stale: { label: 'stale', tone: 'error' },
  missing: { label: 'missing', tone: 'error' },
  timeout: { label: 'timed out', tone: 'warning' },
  error: { label: 'error', tone: 'error' },
  write_denied: { label: 'writes denied', tone: 'warning' },
  unknown: { label: 'unknown', tone: 'neutral' },
};
const REPLICATION: Record<ReplicationState, Status> = {
  in_sync: { label: 'in sync', tone: 'success' },
  syncing: { label: 'syncing', tone: 'info' },
  behind: { label: 'behind', tone: 'warning' },
  stalled: { label: 'stalled', tone: 'error' },
  paused: { label: 'paused', tone: 'neutral' },
  error: { label: 'error', tone: 'error' },
  conflicts: { label: 'conflicts', tone: 'warning' },
};
const EVENTS: Record<EventKind, Status> = {
  failover: { label: 'failover', tone: 'warning' },
  failback: { label: 'failback', tone: 'success' },
  failback_pending: { label: 'failback waiting', tone: 'info' },
  remount: { label: 'remount', tone: 'info' },
  write_denied: { label: 'writes denied', tone: 'warning' },
  repaired: { label: 'repaired', tone: 'success' },
  reordered: { label: 'ranked', tone: 'accent' },
};
const ROLES = { active: 'active', standby: 'standby', replica: 'replica' } as const;

const bytes = (n: number): string => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = n;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value >= 100 || unit === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unit] ?? 'B'}`;
};

const eventView = ({ kind, ...e }: EventState): MountEvent => ({ ...e, status: EVENTS[kind] });

const platformOf: Record<Uuid, StoragePlatform> = {
  [SYSTEMS.willow.id]: 'unraid',
  [SYSTEMS.maple.id]: 'linux',
  [SYSTEMS.frigg.id]: 'proxmox',
  [SYSTEMS.thor.id]: 'proxmox',
  [SYSTEMS.baldur.id]: 'linux',
};

export const GUESTS = {
  jellyfin: ref('0193a6f0-0000-7000-8000-000000000008', 'guest', 'jellyfin'),
  audiobookshelf: ref(uid('guest:audiobookshelf-lxc'), 'guest', 'audiobookshelf'),
  plex: ref('0193a6f0-0000-7000-8000-00000000000d', 'guest', 'plex'),
  sonarr: ref(uid('guest:sonarr'), 'guest', 'sonarr'),
  radarr: ref(uid('guest:radarr'), 'guest', 'radarr'),
  tdarr: ref(uid('guest:tdarr'), 'guest', 'tdarr'),
  calibre: ref(uid('guest:calibre-web'), 'guest', 'calibre-web'),
  kavita: ref(uid('guest:kavita'), 'guest', 'kavita'),
  baldurVm: ref(SYSTEMS.baldur.id, 'guest', 'baldur'),
} satisfies Record<string, Ref>;

const share = (name: string) => ref(uid(`share:${name}`), 'share', name);

export const SHARES = {
  media: share('media'),
  books: share('books'),
  backups: share('backups'),
  audiobooks: share('audiobooks'),
};

const worst = (healths: HealthLevel[]): HealthLevel =>
  healths.includes('critical') ? 'critical' : healths.includes('warn') ? 'warn' : 'ok';

const inScope = (system: Uuid | null, ...ids: Uuid[]) => system === null || ids.includes(system);

const fact = (id: string, label: string, value: Text): Fact => ({ id, label, value });

interface DiskState {
  id: Uuid;
  system: Ref;
  device: string;
  byIdPath: string;
  model: string;
  serial: string;
  sizeBytes: number;
  media: DiskMedia;
  role: string;
  label: string;
  filesystem: string | null;
  usedBytes: number | null;
  temp: number | null;
  pending: number;
  hours: number | null;
  lastTest: string;
  uses: { kind: DiskView['uses'][number]['kind']; name: Text }[];
  inUse: string | null;
  spinDown: boolean;
  pools: string[];
  scrub: string | null;
  headline: string;
}

function disk(
  partial: Partial<DiskState> & Pick<DiskState, 'system' | 'device' | 'model' | 'serial'>,
): DiskState {
  const byId = `/dev/disk/by-id/${partial.media === 'nvme' ? 'nvme' : 'ata'}-${partial.model.replace(/\s+/g, '_')}_${partial.serial}`;
  return {
    id: uid(`disk:${partial.system.name}:${partial.device}`),
    byIdPath: byId,
    sizeBytes: 16 * TB,
    media: 'hdd',
    role: 'Unassigned',
    label: partial.device,
    filesystem: null,
    usedBytes: null,
    temp: 35,
    pending: 0,
    hours: 21_400,
    lastTest: 'Short test passed 2 days ago',
    uses: [],
    inUse: null,
    spinDown: false,
    pools: [],
    scrub: null,
    headline: 'Healthy',
    ...partial,
  };
}

function initialDisks(): DiskState[] {
  const willowArray = (n: number, serial: string, pending = 0): DiskState =>
    disk({
      system: SYSTEMS.willow,
      device: `sd${String.fromCharCode(98 + n)}`,
      model: 'WDC WD161KFGX',
      serial,
      role: `Array disk ${String(n)}`,
      label: `disk${String(n)}`,
      filesystem: 'xfs',
      usedBytes: (9 + n) * TB,
      temp: 34 + n,
      pending,
      lastTest: pending
        ? 'Extended test 1 day ago: 8 pending sectors'
        : 'Short test passed 2 days ago',
      uses: [
        { kind: 'pool', name: txt('Unraid array') },
        { kind: 'share', name: t`share ${SHARES.media}` },
      ],
      inUse: 'It is in the Unraid array; remove it from the array first',
      headline: pending
        ? `Array disk ${String(n)} · 8 pending sectors, rising`
        : `Array disk ${String(n)} · healthy`,
    });
  return [
    disk({
      system: SYSTEMS.willow,
      device: 'sdb',
      model: 'WDC WD181KFGX',
      serial: 'WD-2RG0P1AX',
      sizeBytes: 18 * TB,
      role: 'Parity',
      label: 'parity',
      temp: 33,
      uses: [{ kind: 'pool', name: txt('Unraid array parity') }],
      inUse: 'It holds parity for the Unraid array',
      headline: 'Parity · last check 6 days ago, 0 errors',
    }),
    willowArray(1, 'WD-3HG1K2AB'),
    willowArray(2, 'WD-3HG1K2AC'),
    willowArray(3, 'WD-3HG1K2AD'),
    willowArray(4, 'WD-3HG1K2AE', 8),
    disk({
      system: SYSTEMS.willow,
      device: 'nvme0n1',
      model: 'Samsung 990 PRO 2TB',
      serial: 'S7HENJ0W100201',
      sizeBytes: 2 * TB,
      media: 'nvme',
      role: 'Cache pool',
      label: 'cache',
      filesystem: 'btrfs',
      usedBytes: 620 * GB,
      temp: 41,
      hours: 9_200,
      uses: [
        { kind: 'pool', name: txt('cache pool') },
        { kind: 'share', name: txt('share appdata') },
      ],
      inUse: 'It holds the cache pool',
      headline: 'Cache pool · healthy',
    }),
    ...['sda', 'sdb', 'sdc', 'sdd'].map((device, i) =>
      disk({
        system: SYSTEMS.maple,
        device,
        model: 'Seagate IronWolf Pro 18TB',
        serial: `ZL2${String(4000 + i)}AQ`,
        sizeBytes: 18 * TB,
        role: 'ZFS pool tank (raidz2)',
        label: `tank-${String(i)}`,
        filesystem: 'zfs',
        usedBytes: 11 * TB,
        temp: 36,
        hours: 14_900,
        uses: [
          { kind: 'pool', name: txt('ZFS pool tank') },
          { kind: 'share', name: t`share ${SHARES.media}` },
          { kind: 'share', name: t`share ${SHARES.backups}` },
        ],
        inUse: 'It is in ZFS pool tank',
        spinDown: true,
        scrub: 'tank',
        headline: 'ZFS pool tank (raidz2) · last scrub 3 days ago, 0 errors',
      }),
    ),
    disk({
      system: SYSTEMS.frigg,
      device: 'nvme0n1',
      model: 'WD SN850X 1TB',
      serial: '23401A800117',
      sizeBytes: TB,
      media: 'nvme',
      role: 'ZFS rpool (mirror)',
      label: 'rpool-0',
      filesystem: 'zfs',
      usedBytes: 410 * GB,
      temp: 44,
      hours: 11_100,
      uses: [
        { kind: 'pool', name: txt('ZFS rpool') },
        { kind: 'guest', name: t`LXC ${GUESTS.jellyfin}` },
        { kind: 'guest', name: t`VM ${GUESTS.baldurVm}` },
      ],
      inUse: 'It holds ZFS rpool',
      scrub: 'rpool',
      headline: 'ZFS rpool (mirror) · healthy',
    }),
    disk({
      system: SYSTEMS.frigg,
      device: 'nvme1n1',
      model: 'Samsung 990 PRO 2TB',
      serial: 'S7HENJ0W200417',
      sizeBytes: 2 * TB,
      media: 'nvme',
      label: 'nvme1n1',
      temp: 38,
      hours: 12,
      pools: ['rpool', 'scratch'],
      headline: 'Unassigned · new disk, ready to use',
    }),
    disk({
      system: SYSTEMS.thor,
      device: 'sda',
      model: 'Crucial MX500 2TB',
      serial: '2219E5F1A0C2',
      sizeBytes: 2 * TB,
      media: 'ssd',
      role: 'LVM-thin pool data',
      label: 'data',
      filesystem: 'lvm-thin',
      usedBytes: 1_300 * GB,
      temp: 31,
      hours: 30_200,
      uses: [{ kind: 'pool', name: txt('LVM-thin pool data') }],
      inUse: 'It holds LVM-thin pool data',
      headline: 'LVM-thin pool data · healthy',
    }),
    disk({
      system: SYSTEMS.baldur,
      device: 'vda',
      model: 'QEMU virtual disk',
      serial: 'vm-102-disk-0',
      sizeBytes: 256 * GB,
      media: 'ssd',
      role: 'Root filesystem',
      label: 'root',
      filesystem: 'ext4',
      usedBytes: 141 * GB,
      temp: null,
      hours: null,
      lastTest: 'A QEMU virtual disk reports no SMART data; its health is frigg rpool',
      uses: [{ kind: 'mount', name: txt('/ (root filesystem)') }],
      inUse: 'It holds the root filesystem',
      headline: 'Root filesystem · virtual disk on frigg rpool',
    }),
  ];
}

interface SourceState {
  id: Uuid;
  server: Ref;
  address: string;
  path: string;
  state: SourceKind;
  latencyMs: number | null;
  replication: Text | null;
}

interface ContextState {
  id: Uuid;
  kind: ContextKind;
  consumer: Ref;
  path: string;
  live: boolean;
  detail: Text;
}

interface MountState {
  id: Uuid;
  share: Ref;
  host: Ref;
  target: string;
  protocol: 'nfs4' | 'smb3';
  health: MountHealth;
  sources: SourceState[];
  contexts: ContextState[];
  options: string;
  credential: string | null;
  failover: boolean;
  returnToPrimary: boolean;
  aggression: 'safe' | 'force';
  events: EventState[];
  suggestions: { server: Ref; address: string; path: string; reason: Text }[];
  candidates: { kind: ContextKind; consumer: Ref; path: string }[];
  writeCause: Text | null;
}

const willowAddr = '192.0.2.20';
const mapleAddr = '192.0.2.21';

function initialMounts(now: number): MountState[] {
  const mediaSources = (active: 'willow' | 'maple'): SourceState[] => [
    {
      id: uid('source:media:willow'),
      server: SYSTEMS.willow,
      address: willowAddr,
      path: '/mnt/user/media',
      state: active === 'willow' ? 'active' : 'standby',
      latencyMs: 1.8,
      replication: t`Syncthing with ${SYSTEMS.maple}`,
    },
    {
      id: uid('source:media:maple'),
      server: SYSTEMS.maple,
      address: mapleAddr,
      path: '/tank/media',
      state: active === 'maple' ? 'active' : 'standby',
      latencyMs: 2.4,
      replication: t`Syncthing with ${SYSTEMS.willow}`,
    },
  ];
  const event = (
    key: string,
    ago: number,
    kind: EventKind,
    title: Text,
    reason: Text,
  ): EventState => ({
    id: uid(`event:${key}`),
    at: now - ago * MINUTE,
    kind,
    title,
    reason,
  });
  const ctx = (
    mount: string,
    kind: ContextKind,
    consumer: Ref,
    path: string,
    detail: Text,
  ): ContextState => ({
    id: uid(`context:${mount}:${consumer.name}`),
    kind,
    consumer,
    path,
    live: true,
    detail,
  });
  return [
    {
      id: uid('mount:media:frigg'),
      share: SHARES.media,
      host: SYSTEMS.frigg,
      target: '/mnt/media',
      protocol: 'nfs4',
      health: 'ok',
      sources: mediaSources('maple'),
      contexts: [
        ctx(
          'media-frigg',
          'host',
          SYSTEMS.frigg,
          '/mnt/media',
          txt('systemd mount unit mnt-media.mount'),
        ),
        ctx(
          'media-frigg',
          'lxc',
          GUESTS.jellyfin,
          '/media',
          txt('Bind mount mp0 from the host mount'),
        ),
      ],
      options: 'hard,timeo=600,retrans=2',
      credential: null,
      failover: true,
      returnToPrimary: true,
      aggression: 'safe',
      events: [
        event(
          'media-pending',
          150,
          'failback_pending',
          t`Failback to ${SYSTEMS.willow} waits for idle`,
          t`${SYSTEMS.willow} answers again; ${GUESTS.jellyfin} holds 3 open files and the remount policy is safe`,
        ),
        event(
          'media-failover',
          180,
          'failover',
          t`Failed over from ${SYSTEMS.willow} to ${SYSTEMS.maple}`,
          t`${SYSTEMS.willow} stopped answering NFS for 2 checks while it rebooted for an update`,
        ),
        event(
          'media-ranked',
          3 * 24 * 60,
          'reordered',
          t`Ranked ${SYSTEMS.willow} first`,
          t`operator ranked ${SYSTEMS.willow} 1 and ${SYSTEMS.maple} 2 for share ${SHARES.media}`,
        ),
      ],
      suggestions: [],
      candidates: [
        { kind: 'lxc', consumer: GUESTS.audiobookshelf, path: '/media' },
        { kind: 'vm', consumer: GUESTS.baldurVm, path: '/mnt/media' },
        { kind: 'docker', consumer: GUESTS.tdarr, path: '/data' },
      ],
      writeCause: null,
    },
    {
      id: uid('mount:media:baldur'),
      share: SHARES.media,
      host: SYSTEMS.baldur,
      target: '/mnt/media',
      protocol: 'nfs4',
      health: 'ok',
      sources: mediaSources('willow'),
      contexts: [
        ctx(
          'media-baldur',
          'host',
          SYSTEMS.baldur,
          '/mnt/media',
          txt('systemd mount unit mnt-media.mount'),
        ),
        ctx('media-baldur', 'docker', GUESTS.plex, '/data', txt('Bind from the host mount')),
        ctx('media-baldur', 'docker', GUESTS.sonarr, '/tv', txt('Bind from the host mount')),
      ],
      options: 'hard,timeo=600,retrans=2',
      credential: null,
      failover: true,
      returnToPrimary: true,
      aggression: 'safe',
      events: [],
      suggestions: [],
      candidates: [{ kind: 'docker', consumer: GUESTS.radarr, path: '/movies' }],
      writeCause: null,
    },
    {
      id: uid('mount:books:baldur'),
      share: SHARES.books,
      host: SYSTEMS.baldur,
      target: '/mnt/books',
      protocol: 'smb3',
      health: 'write_denied',
      sources: [
        {
          id: uid('source:books:willow'),
          server: SYSTEMS.willow,
          address: willowAddr,
          path: '/books',
          state: 'active',
          latencyMs: 2.1,
          replication: t`Syncthing with ${SYSTEMS.maple}`,
        },
      ],
      contexts: [
        ctx(
          'books-baldur',
          'host',
          SYSTEMS.baldur,
          '/mnt/books',
          txt('systemd mount unit mnt-books.mount'),
        ),
        ctx('books-baldur', 'docker', GUESTS.calibre, '/books', txt('Bind from the host mount')),
      ],
      options: 'vers=3.1.1,seal',
      credential: 'secret:smb.books',
      failover: true,
      returnToPrimary: true,
      aggression: 'safe',
      events: [
        event(
          'books-denied',
          40,
          'write_denied',
          t`Writes denied on ${SHARES.books}`,
          t`the owner of ${addr('/mnt/user/books')} changed to root:root on ${SYSTEMS.willow}`,
        ),
      ],
      suggestions: [
        {
          server: SYSTEMS.maple,
          address: mapleAddr,
          path: '/books',
          reason: t`${SYSTEMS.maple} exports ${SHARES.books} over SMB and replicates it with ${SYSTEMS.willow}`,
        },
      ],
      candidates: [{ kind: 'docker', consumer: GUESTS.kavita, path: '/books' }],
      writeCause: t`The owner of ${addr('/mnt/user/books')} on ${SYSTEMS.willow} changed to root:root 40 minutes ago, so the share user cannot write`,
    },
    {
      id: uid('mount:backups:thor'),
      share: SHARES.backups,
      host: SYSTEMS.thor,
      target: '/mnt/backups',
      protocol: 'nfs4',
      health: 'ok',
      sources: [
        {
          id: uid('source:backups:maple'),
          server: SYSTEMS.maple,
          address: mapleAddr,
          path: '/tank/backups',
          state: 'active',
          latencyMs: 2.0,
          replication: t`rsync to ${SYSTEMS.willow} nightly`,
        },
      ],
      contexts: [
        ctx(
          'backups-thor',
          'host',
          SYSTEMS.thor,
          '/mnt/backups',
          txt('Proxmox storage backups, the vzdump target'),
        ),
      ],
      options: 'hard',
      credential: null,
      failover: false,
      returnToPrimary: false,
      aggression: 'safe',
      events: [],
      suggestions: [
        {
          server: SYSTEMS.willow,
          address: willowAddr,
          path: '/mnt/user/backups',
          reason: t`${SYSTEMS.willow} holds a nightly copy of ${SHARES.backups}`,
        },
      ],
      candidates: [],
      writeCause: null,
    },
  ];
}

interface EndpointState {
  id: Uuid;
  system: Ref;
  role: 'active' | 'standby' | 'replica';
}

interface FolderState {
  id: Uuid;
  label: string;
  locations: { system: Ref; rootId: Uuid; subpath: string }[];
}

interface PairState {
  id: Uuid;
  name: string;
  engine: ReplicationEngine;
  direction: ReplicationDirection;
  source: Uuid | null;
  endpoints: EndpointState[];
  folders: FolderState[];
  ignores: string[];
  deletes: DeletePolicy;
  settings: Record<string, string | number | boolean>;
  paused: boolean;
  behindFiles: number;
  behindBytes: number;
  lastSyncAt: number;
  stalled: Text | null;
  conflicts: { id: Uuid; path: string; sizes: [number, number]; modified: [number, number] }[];
  lastVerify: Text | null;
  mountsServed: number;
}

const root = (system: Ref, path: string, label: string): PathRoot => ({
  id: uid(`root:${system.name}:${path}`),
  system,
  path,
  label,
});

const ROOTS: PathRoot[] = [
  root(SYSTEMS.willow, '/mnt/user/media', 'share media'),
  root(SYSTEMS.willow, '/mnt/user/books', 'share books'),
  root(SYSTEMS.willow, '/mnt/user/audiobooks', 'share audiobooks'),
  root(SYSTEMS.willow, '/mnt/user/backups', 'share backups'),
  root(SYSTEMS.maple, '/tank/media', 'dataset tank/media'),
  root(SYSTEMS.maple, '/tank/books', 'dataset tank/books'),
  root(SYSTEMS.maple, '/tank/audiobooks', 'dataset tank/audiobooks'),
  root(SYSTEMS.maple, '/tank/backups', 'dataset tank/backups'),
  root(SYSTEMS.frigg, '/srv', 'files root /srv'),
];

const rootOf = (system: Ref, path: string): Uuid =>
  ROOTS.find(r => r.system.id === system.id && r.path === path)?.id ?? '';

function initialPairs(now: number): PairState[] {
  const endpoint = (pair: string, system: Ref, role: EndpointState['role']): EndpointState => ({
    id: uid(`endpoint:${pair}:${system.name}`),
    system,
    role,
  });
  const folder = (pair: string, label: string, paths: [Ref, string][]): FolderState => ({
    id: uid(`folder:${pair}:${label}`),
    label,
    locations: paths.map(([system, path]) => ({
      system,
      rootId: rootOf(system, path),
      subpath: '',
    })),
  });
  return [
    {
      id: uid('replication:media'),
      name: 'media',
      engine: 'syncthing',
      direction: 'two_way',
      source: null,
      endpoints: [
        endpoint('media', SYSTEMS.willow, 'active'),
        endpoint('media', SYSTEMS.maple, 'standby'),
      ],
      folders: [
        folder('media', 'media', [
          [SYSTEMS.willow, '/mnt/user/media'],
          [SYSTEMS.maple, '/tank/media'],
        ]),
      ],
      ignores: ['.Trash-*', '*.partial'],
      deletes: 'keep_on_target',
      settings: { rescanSeconds: 3600, versioning: 'simple', ignorePerms: false },
      paused: false,
      behindFiles: 1204,
      behindBytes: 38 * GB,
      lastSyncAt: now - 6 * 60 * MINUTE,
      stalled: t`Syncthing on ${SYSTEMS.maple} cannot write 212 files under ${addr('/tank/media/tv')}: permission denied (owner root:root)`,
      conflicts: [],
      lastVerify: txt('2 days ago: checksums match on 48,210 files'),
      mountsServed: 2,
    },
    {
      id: uid('replication:books'),
      name: 'books',
      engine: 'syncthing',
      direction: 'two_way',
      source: null,
      endpoints: [
        endpoint('books', SYSTEMS.willow, 'active'),
        endpoint('books', SYSTEMS.maple, 'standby'),
      ],
      folders: [
        folder('books', 'books', [
          [SYSTEMS.willow, '/mnt/user/books'],
          [SYSTEMS.maple, '/tank/books'],
        ]),
      ],
      ignores: [],
      deletes: 'keep_on_target',
      settings: { rescanSeconds: 3600, versioning: 'none', ignorePerms: false },
      paused: false,
      behindFiles: 0,
      behindBytes: 0,
      lastSyncAt: now - 5 * MINUTE,
      stalled: null,
      conflicts: [
        {
          id: uid('conflict:books:1'),
          path: 'Pratchett/Guards! Guards!/cover.jpg',
          sizes: [4_812, 4_790],
          modified: [now - 30 * MINUTE, now - 28 * MINUTE],
        },
        {
          id: uid('conflict:books:2'),
          path: 'Le Guin/The Dispossessed/cover.jpg',
          sizes: [412_000, 389_000],
          modified: [now - 3 * 60 * MINUTE, now - 2 * 60 * MINUTE],
        },
        {
          id: uid('conflict:books:3'),
          path: 'metadata.db',
          sizes: [28_400_000, 28_350_000],
          modified: [now - 6 * MINUTE, now - 7 * MINUTE],
        },
      ],
      lastVerify: null,
      mountsServed: 1,
    },
    {
      id: uid('replication:backups'),
      name: 'backups',
      engine: 'rsync',
      direction: 'one_way',
      source: uid('endpoint:backups:maple'),
      endpoints: [
        endpoint('backups', SYSTEMS.maple, 'active'),
        endpoint('backups', SYSTEMS.willow, 'standby'),
      ],
      folders: [
        folder('backups', 'backups', [
          [SYSTEMS.maple, '/tank/backups'],
          [SYSTEMS.willow, '/mnt/user/backups'],
        ]),
      ],
      ignores: [],
      deletes: 'keep_on_target',
      settings: { schedule: '0 3 * * *', bandwidthMbps: 0, checksum: true },
      paused: false,
      behindFiles: 0,
      behindBytes: 0,
      lastSyncAt: now - 9 * 60 * MINUTE,
      stalled: null,
      conflicts: [],
      lastVerify: txt('9 hours ago: checksums match on 1,380 files'),
      mountsServed: 1,
    },
  ];
}

const ENGINES: EngineCapability[] = [
  {
    engine: 'syncthing',
    label: 'Syncthing',
    features: ['two_way', 'multi_endpoint', 'ignores'],
    settings: [
      field({
        id: 'rescanSeconds',
        label: 'Rescan interval in seconds',
        kind: 'number',
        value: 3600,
        help: txt('From 60 to 86,400'),
      }),
      field({
        id: 'versioning',
        label: 'Versioning',
        kind: 'select',
        value: 'none',
        options: [
          option('none', 'Off'),
          option('simple', 'Simple, keeps 5 versions'),
          option('staggered', 'Staggered, keeps 1 year'),
        ],
      }),
      field({ id: 'ignorePerms', label: 'Ignore permissions', kind: 'toggle', value: false }),
    ],
  },
  {
    engine: 'rsync',
    label: 'rsync',
    features: ['ignores'],
    settings: [
      field({ id: 'schedule', label: 'Schedule (cron)', kind: 'text', value: '0 3 * * *' }),
      field({
        id: 'bandwidthMbps',
        label: 'Bandwidth limit in Mb/s',
        kind: 'number',
        value: 0,
        help: txt('0 means no limit'),
      }),
      field({ id: 'checksum', label: 'Compare by checksum', kind: 'toggle', value: true }),
    ],
  },
  {
    engine: 'zfs_send',
    label: 'ZFS send',
    features: [],
    settings: [
      field({ id: 'schedule', label: 'Schedule (cron)', kind: 'text', value: '0 * * * *' }),
      field({ id: 'keep', label: 'Snapshots to keep', kind: 'number', value: 48 }),
    ],
  },
];

const deletePolicies = [
  { value: 'keep_on_target' as const, label: txt('Keep deleted files on the other side') },
  { value: 'mirror' as const, label: txt('Mirror deletes to the other side') },
];

export interface StorageApi {
  addMount?: (share: Ref, host: Ref, target: string, consumer: Ref, path: string) => void;
  mountsOf?: (consumerId: Uuid) => MountSummary[];
}

export function storageHandlers(
  actions: ActionRegistry,
  plans: PlanRegistry,
  clock: () => Date,
  api: StorageApi = {},
): DesignHandlers {
  const now = () => clock().getTime();
  const disks = initialDisks();
  const mounts = initialMounts(now());
  const pairs = initialPairs(now());
  const missing = (what: string) => fail(404, 'not_found', `${what} is not in this fleet`);

  const framing = (word: string, system: Uuid | null) => {
    const current = storageSystems.find(x => x.id === system) ?? null;
    return {
      title: current ? t`${word} on ${current}` : txt(word),
      scopes: [
        { id: null, label: txt('Fleet'), current: current === null },
        ...storageSystems.map(x => ({ id: x.id, label: t`${x}`, current: x.id === current?.id })),
      ],
    };
  };

  const usageOf = (ds: DiskState[]) => {
    const used = ds.reduce((sum, d) => sum + (d.usedBytes ?? 0), 0);
    const total = ds.reduce((sum, d) => sum + d.sizeBytes, 0);
    return {
      percent: total ? Math.round((used / total) * 100) : 0,
      label: txt(`${bytes(used)} of ${bytes(total)}`),
    };
  };

  const pairTitle = (p: PairState): Text => {
    const ordered =
      p.direction === 'one_way'
        ? [...p.endpoints].sort((a, b) => (a.id === p.source ? -1 : b.id === p.source ? 1 : 0))
        : p.endpoints;
    const arrow = p.direction === 'two_way' ? ' ↔ ' : ' → ';
    const out: Text = [{ text: `${p.name}: ` }];
    ordered.forEach((e, i) => {
      if (i) out.push({ text: arrow });
      out.push({ ref: e.system });
    });
    return out;
  };

  const diskHealth = (d: DiskState): HealthLevel => (d.pending > 0 ? 'warn' : 'ok');

  const mountOverall = (m: MountState): HealthLevel =>
    m.health === 'ok'
      ? m.sources.some((s, i) => s.state === 'active' && i > 0)
        ? 'warn'
        : 'ok'
      : m.health === 'write_denied'
        ? 'warn'
        : 'critical';

  const pairState = (p: PairState): ReplicationState =>
    p.paused
      ? 'paused'
      : p.conflicts.length
        ? 'conflicts'
        : p.stalled
          ? 'stalled'
          : p.behindFiles
            ? 'behind'
            : 'in_sync';

  const pairHealth = (p: PairState): HealthLevel => {
    const state = pairState(p);
    return state === 'in_sync' || state === 'paused'
      ? 'ok'
      : state === 'stalled' || state === 'error'
        ? 'critical'
        : 'warn';
  };

  const activeOf = (p: PairState) => p.endpoints.find(e => e.role === 'active') ?? p.endpoints[0];
  const standbyOf = (p: PairState) => p.endpoints.find(e => e.role !== 'active');

  function diskActions(d: DiskState): AllowedAction[] {
    const where = t`${d.system} ${d.device}`;
    const simple = (
      kind: 'smart_test' | 'identify' | 'scrub' | 'spin_down',
      label: string,
      available = true,
      reason: string | null = null,
    ) =>
      actions.define({
        id: `${d.id}:${kind}`,
        label,
        ariaLabel: t`${label} on ${d.system} ${d.device}`,
        available,
        reason,
        plan: () => ({
          tool: `storage.disk.${kind}`,
          title: t`${label} on ${d.system} ${d.device}`,
          summary: t`${label} runs on ${d.system}; nothing on the disk changes`,
          risk: 'low',
          role: 'operator',
          changes: [
            {
              action: 'keep',
              provider: platformOf[d.system.id] ?? 'linux',
              target: d.byIdPath,
              subject: where,
              summary: txt(label),
            },
          ],
        }),
        apply: () => t`${label} started on ${d.system} ${d.device}`,
      });
    const list: AllowedAction[] = [];
    if (d.temp !== null)
      list.push(simple('smart_test', d.pending ? 'Run extended SMART test' : 'Run SMART test'));
    if (d.media !== 'nvme' || d.inUse === null) list.push(simple('identify', 'Identify'));
    if (d.scrub) list.push(simple('scrub', `Scrub ${d.scrub}`));
    if (d.media === 'hdd')
      list.push(
        simple(
          'spin_down',
          'Spin down',
          d.spinDown,
          d.spinDown ? null : 'Array disks spin down on the Unraid schedule',
        ),
      );
    if (d.pools.length)
      list.push(
        actions.define({
          id: `${d.id}:add_to_pool`,
          label: 'Add to a pool',
          ariaLabel: t`Add ${d.system} ${d.device} to a pool`,
          form: {
            title: t`Add ${d.system} ${d.device} to a pool`,
            fields: [
              field({
                id: 'pool',
                label: 'Pool',
                kind: 'select',
                value: '',
                required: true,
                options: d.pools.map(p => option(p, p)),
              }),
            ],
          },
          plan: values => {
            const pool = text(values, 'pool');
            if (!d.pools.includes(pool))
              return fail(422, 'invalid', 'Choose one of the pools offered for this disk.', 'pool');
            return {
              tool: 'storage.disk.add_to_pool',
              title: t`Add ${d.device} to ${pool}`,
              summary: t`${d.system} ${d.device} joins ${pool}; its contents are erased`,
              risk: 'destructive',
              role: 'admin',
              changes: [
                {
                  action: 'remove',
                  provider: 'zfs',
                  target: d.byIdPath,
                  subject: where,
                  summary: txt('Erases the disk and adds it as a new vdev'),
                  before: txt('Unassigned'),
                  after: txt(pool),
                },
              ],
              confirmation: {
                kind: 'typed',
                phrase: d.byIdPath,
                prompt: txt('Type the device path to confirm:'),
              },
              permanent: txt('Permanent: a vdev cannot be removed from a raidz pool.'),
            };
          },
          apply: values => {
            d.role = `ZFS pool ${text(values, 'pool')}`;
            d.inUse = `It is in ZFS pool ${text(values, 'pool')}`;
            d.pools = [];
            d.headline = `${d.role} · healthy`;
            return t`${d.device} on ${d.system} is in ${text(values, 'pool')}`;
          },
        }),
      );
    if (d.pending > 0)
      list.push(
        actions.define({
          id: `${d.id}:replace`,
          label: 'Replace',
          ariaLabel: t`Replace ${d.system} ${d.device}`,
          plan: () => ({
            tool: 'storage.disk.replace',
            title: t`Replace ${d.device} on ${d.system}`,
            summary: t`Unraid rebuilds ${d.role} onto a new disk from parity`,
            risk: 'high',
            role: 'admin',
            changes: [
              {
                action: 'change',
                provider: 'unraid',
                target: d.byIdPath,
                subject: where,
                summary: txt(
                  'Stops the array, assigns the new disk to the slot and rebuilds from parity',
                ),
                before: txt(d.serial),
                after: txt('the new disk'),
              },
            ],
            rollback: txt('Rollback: reassign the old disk to the slot before the rebuild starts.'),
          }),
          apply: () => t`${d.system} ${d.device} rebuild is scheduled`,
        }),
      );
    list.push(
      editAction(actions, {
        id: d.id,
        noun: 'disk',
        name: where,
        provider: platformOf[d.system.id] ?? 'linux',
        tool: 'storage.disk.update',
        fields: [
          field({ id: 'label', label: 'Label', kind: 'text', value: d.label, required: true }),
        ],
        save: values => {
          d.label = text(values, 'label');
        },
        risk: 'low',
      }),
    );
    list.push(
      actions.define({
        id: `${d.id}:format`,
        label: 'Format',
        ariaLabel: t`Format ${d.system} ${d.device}`,
        intent: 'destructive',
        available: d.inUse === null,
        reason: d.inUse,
        plan: () => ({
          tool: 'storage.disk.format',
          title: t`Format ${d.device} on ${d.system}`,
          summary: t`Erases ${d.system} ${d.device} (${d.model}) and makes it directory storage scratch`,
          risk: 'destructive',
          role: 'admin',
          changes: [
            {
              action: 'remove',
              provider: platformOf[d.system.id] ?? 'linux',
              target: d.byIdPath,
              subject: where,
              summary: t`Erase every partition and signature on ${d.device}, serial ${addr(d.serial)}`,
              before: txt('Blank disk'),
              after: txt('Erased'),
            },
            {
              action: 'add',
              provider: platformOf[d.system.id] ?? 'linux',
              target: d.byIdPath,
              subject: where,
              summary: txt('Write a GPT partition table with one partition'),
              after: txt('GPT · 1 partition'),
            },
            {
              action: 'add',
              provider: platformOf[d.system.id] ?? 'linux',
              target: d.byIdPath,
              subject: where,
              summary: txt('Create an ext4 filesystem labelled scratch'),
              after: txt('ext4 scratch'),
            },
            {
              action: 'add',
              provider: 'proxmox',
              target: `${d.system.id}/storage/scratch`,
              subject: t`${d.system}`,
              summary: t`Add Proxmox directory storage scratch at ${addr('/mnt/pve/scratch')}`,
              after: txt('storage scratch'),
            },
          ],
          confirmation: {
            kind: 'typed',
            phrase: d.byIdPath,
            prompt: txt('Type the device path to confirm:'),
          },
          permanent: txt('Permanent: the erased data cannot be recovered.'),
        }),
        apply: () => {
          d.filesystem = 'ext4';
          d.role = 'Proxmox directory storage scratch';
          d.usedBytes = 0;
          d.headline = 'Proxmox directory storage scratch · empty';
          d.uses = [{ kind: 'pool', name: txt('directory storage scratch') }];
          d.inUse = 'It holds directory storage scratch';
          d.pools = [];
          return t`Formatted ${d.device} on ${d.system} as ext4 and added storage scratch`;
        },
      }),
    );
    return list;
  }

  function diskRemediation(d: DiskState): RemediationView | null {
    if (d.pending === 0) return null;
    const all = diskActions(d);
    return {
      id: `${d.id}:remedy`,
      health: 'warn',
      title: t`${d.system} ${d.device}: 8 pending sectors, rising`,
      cause: txt(
        'The extended SMART test found 8 pending sectors; there were none a week ago. The disk may fail.',
      ),
      actions: all
        .filter(a => a.id.endsWith(':smart_test') || a.id.endsWith(':replace'))
        .map(a => (a.id.endsWith(':smart_test') ? { ...a, intent: 'primary' as const } : a)),
    };
  }

  function diskView(d: DiskState): DiskView {
    return {
      id: d.id,
      system: d.system,
      device: d.device,
      model: d.model,
      size: bytes(d.sizeBytes),
      mediaLabel: MEDIA[d.media],
      health: diskHealth(d),
      headline: txt(d.headline),
      facts: [
        fact('serial', 'Serial', [{ addr: d.serial }]),
        fact('by-id', 'Device path', [{ addr: d.byIdPath }]),
        fact('role', 'Role', txt(d.role)),
        fact('label', 'Label', txt(d.label)),
        fact('filesystem', 'Filesystem', txt(d.filesystem ?? 'None')),
      ],
      smart:
        d.temp === null
          ? [fact('smart', 'Status', txt(d.lastTest))]
          : [
              fact('test', 'Last test', txt(d.lastTest)),
              fact('temperature', 'Temperature', txt(`${String(d.temp)} °C`)),
              fact('pending', 'Pending sectors', txt(String(d.pending))),
              fact('hours', 'Power-on hours', txt((d.hours ?? 0).toLocaleString('en-US'))),
              fact(
                'trend',
                'Trend',
                txt(d.pending ? 'Pending sectors rose from 0 to 8 this week' : 'Steady'),
              ),
            ],
      uses: d.uses.map((u, i) => ({
        id: uid(`${d.id}:use:${String(i)}`),
        kind: u.kind,
        name: u.name,
      })),
      actions: diskActions(d),
      remediation: diskRemediation(d),
    };
  }

  function addEvent(m: MountState, kind: EventKind, title: Text, reason: Text) {
    m.events = [
      {
        id: uid(`event:${m.id}:${String(m.events.length)}:${String(now())}`),
        at: now(),
        kind,
        title,
        reason,
      },
      ...m.events,
    ];
  }

  const activeSource = (m: MountState) => m.sources.find(s => s.state === 'active');

  function failoverAction(
    m: MountState,
    s: SourceState,
    label: Text,
    intent: 'primary' | 'secondary' = 'secondary',
  ): AllowedAction {
    const rank = m.sources.indexOf(s) + 1;
    return actions.define({
      id: `${m.id}:${s.id}:failover`,
      label,
      ariaLabel: t`Use ${s.server} now for ${m.share} on ${m.host}`,
      intent,
      available: s.state !== 'active',
      reason: s.state === 'active' ? t`${s.server} already serves this mount` : null,
      plan: () => ({
        tool: 'storage.mount.failover',
        title: t`Fail over ${addr(m.target)} on ${m.host} to ${s.server}`,
        summary: t`${m.host} drains ${addr(m.target)} for 15 s, then mounts from ${s.server}`,
        risk: 'high',
        role: 'operator',
        changes: [
          {
            action: 'change',
            provider: 'orca',
            target: `${m.id}/source`,
            subject: t`${m.host} ${addr(m.target)}`,
            summary: t`Mount from ${s.server}`,
            before: activeSource(m) ? t`${activeSource(m)?.server ?? s.server}` : null,
            after: t`${s.server}`,
          },
          ...m.contexts
            .filter(c => c.kind !== 'host')
            .map(c => ({
              action: 'keep' as const,
              provider: c.kind === 'lxc' ? 'proxmox' : 'docker',
              target: c.id,
              subject: t`${c.consumer}`,
              summary: txt('Keeps its bind; sees the new source after the remount'),
            })),
        ],
        rollback: txt('Rollback: fail back to the first-ranked source.'),
      }),
      apply: () => {
        m.sources = m.sources.map(x => ({ ...x, state: x.id === s.id ? 'active' : 'standby' }));
        addEvent(
          m,
          rank === 1 ? 'failback' : 'failover',
          t`${rank === 1 ? 'Failed back' : 'Failed over'} to ${s.server}`,
          txt('operator chose the source'),
        );
        return t`${addr(m.target)} on ${m.host} is mounted from ${s.server}`;
      },
    });
  }

  function repairAction(m: MountState, intent: 'primary' | 'secondary'): AllowedAction {
    const server = activeSource(m)?.server ?? SYSTEMS.willow;
    return actions.define({
      id: `${m.id}:repair`,
      label: 'Repair permissions',
      ariaLabel: t`Repair permissions on ${m.share}`,
      intent,
      available: m.health === 'write_denied',
      reason: m.health === 'write_denied' ? null : t`${m.share} on ${m.host} can write`,
      plan: () => ({
        tool: 'storage.share.repair_permissions',
        title: t`Repair permissions on ${m.share}`,
        summary: t`Sets the owner and mode of ${addr(`/mnt/user/${m.share.name}`)} on ${server} back to the share user`,
        risk: 'medium',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: 'storage',
            target: `${server.id}/mnt/user/${m.share.name}`,
            subject: t`${server} ${addr(`/mnt/user/${m.share.name}`)}`,
            summary: txt('Owner and mode, recursively'),
            before: txt('root:root 0755'),
            after: txt('nobody:users 0775'),
          },
        ],
        rollback: txt('Rollback: restore root:root 0755.'),
      }),
      apply: () => {
        m.health = 'ok';
        m.writeCause = null;
        addEvent(
          m,
          'repaired',
          t`Repaired permissions on ${m.share}`,
          t`owner set to nobody:users 0775 on ${server}`,
        );
        return t`${m.share} on ${m.host} can write again`;
      },
    });
  }

  function remountAction(m: MountState): AllowedAction {
    return actions.define({
      id: `${m.id}:remount`,
      label: 'Remount',
      ariaLabel: t`Remount ${m.share} on ${m.host}`,
      plan: () => ({
        tool: 'storage.mount.remount',
        title: t`Remount ${addr(m.target)} on ${m.host}`,
        summary:
          m.aggression === 'safe'
            ? txt('Remounts when the mount is idle')
            : txt('Remounts now, under load'),
        risk: 'medium',
        role: 'operator',
        changes: [
          {
            action: 'change',
            provider: 'systemd',
            target: `${m.id}/unit`,
            subject: t`${m.host} ${addr(m.target)}`,
            summary: txt('Unmount and mount again from the first live source'),
          },
        ],
        rollback: null,
      }),
      apply: () => {
        addEvent(m, 'remount', txt('Remounted'), txt('operator remounted'));
        return t`${addr(m.target)} on ${m.host} is remounted`;
      },
    });
  }

  function mountRemediation(m: MountState): RemediationView | null {
    if (m.health === 'write_denied')
      return {
        id: `${m.id}:remedy`,
        health: 'warn',
        title: t`${m.share} on ${m.host}: writes denied`,
        cause: m.writeCause,
        actions: [repairAction(m, 'primary'), remountAction(m)],
      };
    const first = m.sources[0];
    const active = activeSource(m);
    if (first && active && first.id !== active.id)
      return {
        id: `${m.id}:remedy`,
        health: 'warn',
        title: t`${m.share} on ${m.host} runs on ${active.server}, rank ${m.sources.indexOf(active) + 1}`,
        cause: t`${first.server} answers again; the failback waits for idle because ${GUESTS.jellyfin} holds 3 open files`,
        actions: [failoverAction(m, first, t`Fail back to ${first.server} now`, 'primary')],
      };
    return null;
  }

  function sourceActions(m: MountState, s: SourceState): AllowedAction[] {
    return [
      failoverAction(m, s, txt('Use now')),
      editAction(actions, {
        id: s.id,
        noun: 'source',
        name: t`${s.server}`,
        provider: 'orca',
        tool: 'storage.share.route.update',
        fields: [
          field({
            id: 'address',
            label: 'Address',
            kind: 'text',
            value: s.address,
            required: true,
            masked: true,
          }),
          field({
            id: 'path',
            label: 'Export path',
            kind: 'text',
            value: s.path,
            required: true,
            masked: true,
          }),
        ],
        validate: values =>
          text(values, 'path').startsWith('/')
            ? null
            : fail(
                422,
                'invalid',
                'The export path must be absolute, such as /mnt/user/media.',
                'path',
              ),
        save: values => {
          for (const p of mounts.filter(x => x.share.id === m.share.id))
            for (const x of p.sources)
              if (x.id === s.id) {
                x.address = text(values, 'address');
                x.path = text(values, 'path');
              }
        },
      }),
      deleteAction(actions, {
        id: s.id,
        noun: 'source',
        name: t`${s.server}`,
        provider: 'orca',
        tool: 'storage.share.route.delete',
        available: m.sources.length > 1 && s.state !== 'active',
        reason:
          m.sources.length > 1
            ? s.state === 'active'
              ? 'It serves the mount now; fail over first'
              : null
            : 'It is the only source of the share',
        keeps: t`${s.server} stops being a source of ${m.share}; its data is kept`,
        remove: () => {
          for (const p of mounts.filter(x => x.share.id === m.share.id))
            p.sources = p.sources.filter(x => x.id !== s.id);
        },
      }),
    ];
  }

  function contextActions(m: MountState, c: ContextState): AllowedAction[] {
    if (c.kind === 'host') return [];
    return [
      editAction(actions, {
        id: c.id,
        noun: 'mount point',
        name: t`${c.consumer}`,
        provider: c.kind === 'lxc' ? 'proxmox' : c.kind === 'docker' ? 'docker' : 'guest agent',
        tool: 'storage.mount.context.update',
        fields: [
          field({
            id: 'path',
            label: 'Path inside',
            kind: 'text',
            value: c.path,
            required: true,
            masked: true,
          }),
        ],
        validate: values =>
          text(values, 'path').startsWith('/')
            ? null
            : fail(422, 'invalid', 'The path inside must be absolute, such as /media.', 'path'),
        save: values => {
          c.path = text(values, 'path');
        },
      }),
      deleteAction(actions, {
        id: c.id,
        noun: 'mount point',
        name: t`${c.consumer}`,
        provider: c.kind === 'lxc' ? 'proxmox' : 'docker',
        tool: 'storage.mount.context.delete',
        keeps: t`${c.consumer} loses ${addr(c.path)}; the share data is kept`,
        remove: () => {
          m.contexts = m.contexts.filter(x => x.id !== c.id);
        },
      }),
    ];
  }

  const kindLabel: Record<ContextKind, string> = {
    host: 'host',
    lxc: 'LXC',
    docker: 'Docker',
    vm: 'VM',
  };

  function mountActions(m: MountState): AllowedAction[] {
    const useIn = actions.define({
      id: `${m.id}:context`,
      label: 'Use in another context',
      ariaLabel: t`Use ${m.share} on ${m.host} in another context`,
      available: m.candidates.length > 0,
      reason: m.candidates.length
        ? null
        : t`Every guest and container on ${m.host} already uses this mount`,
      form: {
        title: t`Use ${m.share} in another context`,
        fields: [
          field({
            id: 'consumer',
            label: 'Guest or container',
            kind: 'select',
            value: '',
            required: true,
            options: m.candidates.map(c =>
              option(c.consumer.id, t`${kindLabel[c.kind]} ${c.consumer}`),
            ),
          }),
          field({
            id: 'path',
            label: 'Path inside',
            kind: 'text',
            value: '',
            required: true,
            masked: true,
            help: txt('An absolute path, such as /media'),
          }),
        ],
      },
      plan: values => {
        const candidate = m.candidates.find(c => c.consumer.id === text(values, 'consumer'));
        if (!candidate) return fail(422, 'invalid', 'Choose a guest or container.', 'consumer');
        const path = text(values, 'path');
        if (!path.startsWith('/'))
          return fail(422, 'invalid', 'The path inside must be absolute, such as /media.', 'path');
        const how =
          candidate.kind === 'lxc'
            ? t`Add mount point ${addr(m.target)} → ${addr(path)} to LXC ${candidate.consumer}`
            : candidate.kind === 'docker'
              ? t`Bind ${addr(m.target)} → ${addr(path)} into container ${candidate.consumer} and recreate it`
              : t`Mount ${m.share} inside VM ${candidate.consumer} at ${addr(path)} through the guest agent`;
        return {
          tool: 'storage.mount.context.create',
          title: t`Use ${m.share} in ${kindLabel[candidate.kind]} ${candidate.consumer}`,
          summary: how,
          risk: candidate.kind === 'docker' ? 'medium' : 'low',
          role: 'operator',
          changes: [
            {
              action: 'add',
              provider:
                candidate.kind === 'lxc'
                  ? 'proxmox'
                  : candidate.kind === 'docker'
                    ? 'docker'
                    : 'guest agent',
              target: `${m.id}/${candidate.consumer.id}`,
              subject: t`${candidate.consumer}`,
              summary: how,
              after: t`${addr(m.target)} → ${addr(path)}`,
            },
          ],
          rollback: t`Rollback: remove the mount from ${candidate.consumer}.`,
        };
      },
      apply: values => {
        const candidate = m.candidates.find(c => c.consumer.id === text(values, 'consumer'));
        if (!candidate) return txt('Nothing changed');
        m.contexts = [
          ...m.contexts,
          {
            id: uid(`context:${m.id}:${candidate.consumer.name}`),
            kind: candidate.kind,
            consumer: candidate.consumer,
            path: text(values, 'path'),
            live: true,
            detail: txt('Added by operator'),
          },
        ];
        m.candidates = m.candidates.filter(c => c.consumer.id !== candidate.consumer.id);
        return t`${m.share} is mounted in ${candidate.consumer} at ${addr(text(values, 'path'))}`;
      },
    });
    const settings = editAction(actions, {
      id: m.id,
      noun: 'mount',
      name: t`${m.share} on ${m.host}`,
      provider: 'orca',
      tool: 'storage.mount.update',
      fields: [
        field({
          id: 'options',
          label: 'Mount options',
          kind: 'text',
          value: m.options,
          masked: true,
        }),
        ...(m.protocol === 'smb3'
          ? [
              field({
                id: 'credential',
                label: 'Credential',
                kind: 'secret_ref',
                value: m.credential ?? '',
                help: txt('A secret reference, such as secret:smb.books'),
              }),
            ]
          : []),
        field({
          id: 'failover',
          label: 'Fail over down the ranked sources',
          kind: 'toggle',
          value: m.failover,
        }),
        field({
          id: 'returnToPrimary',
          label: 'Fail back to the first source',
          kind: 'toggle',
          value: m.returnToPrimary,
        }),
        field({
          id: 'aggression',
          label: 'Remount',
          kind: 'select',
          value: m.aggression,
          options: [option('safe', 'When idle'), option('force', 'Now, under load')],
        }),
      ],
      validate: values => {
        const credential = text(values, 'credential');
        return m.protocol === 'smb3' && !credential.startsWith('secret:')
          ? fail(
              422,
              'invalid',
              'A credential is a secret reference that starts with secret:',
              'credential',
            )
          : null;
      },
      save: values => {
        m.options = text(values, 'options');
        if (m.protocol === 'smb3') m.credential = text(values, 'credential');
        m.failover = bool(values, 'failover');
        m.returnToPrimary = bool(values, 'returnToPrimary');
        m.aggression = text(values, 'aggression') === 'force' ? 'force' : 'safe';
      },
    });
    return [
      useIn,
      settings,
      remountAction(m),
      deleteAction(actions, {
        id: m.id,
        noun: 'mount',
        name: t`${m.share} on ${m.host}`,
        provider: 'orca',
        tool: 'storage.mount.delete',
        available: m.contexts.every(c => c.kind === 'host'),
        reason: m.contexts.some(c => c.kind !== 'host')
          ? 'Guests or containers still use it; remove them first'
          : null,
        keeps: t`Unmounts ${addr(m.target)} on ${m.host}; the share data is kept`,
        remove: () => {
          mounts.splice(mounts.indexOf(m), 1);
        },
      }),
    ];
  }

  const protocolLabel = { nfs4: 'NFS 4.2', smb3: 'SMB 3.1.1' } as const;

  const mountHeadline = (m: MountState): Text => {
    const active = activeSource(m);
    if (m.health === 'write_denied') return t`Readable · writes denied since 40 minutes ago`;
    if (!active) return txt('No source answers');
    const rank = m.sources.indexOf(active) + 1;
    const pending = m.events[0]?.kind === 'failback_pending' && rank > 1;
    return pending
      ? t`On ${active.server} (rank ${rank}) since 3 hours ago · failback to ${m.sources[0]?.server ?? active.server} waits for idle`
      : t`On ${active.server} (rank ${rank})`;
  };

  function summaryOf(m: MountState): MountSummary {
    return {
      id: m.id,
      share: m.share,
      host: m.host,
      target: m.target,
      protocol: { kind: m.protocol, label: protocolLabel[m.protocol] },
      status: MOUNT_HEALTH[m.health],
      overall: mountOverall(m),
      headline: mountHeadline(m),
      sources: m.sources.map(({ state, ...s }, i) => ({
        ...s,
        status: SOURCES[state],
        rank: i + 1,
        actions: sourceActions(m, { state, ...s }),
      })),
      contexts: m.contexts.map(c => ({
        id: c.id,
        kindLabel: CONTEXTS[c.kind],
        consumer: c.consumer,
        effective:
          c.kind === 'host'
            ? t`${addr(activeSource(m)?.address ?? '')}:${addr(activeSource(m)?.path ?? '')} → ${addr(c.path)}`
            : t`${addr(m.target)} → ${addr(c.path)}`,
        live: c.live,
        detail: c.detail,
        actions: contextActions(m, c),
      })),
      lastEvent: m.events[0] ? eventView(m.events[0]) : null,
      remediation: mountRemediation(m),
    };
  }

  function mountDetail(m: MountState): MountDetail {
    const placements = mounts.filter(x => x.share.id === m.share.id).length;
    return {
      ...summaryOf(m),
      rankNote: t`orca mounts the first live source and fails over down the list. The order applies to all ${placements} mounts of share ${m.share}.`,
      rank: actions.define({
        id: `${m.id}:rank`,
        label: 'Save order',
        ariaLabel: t`Save order for share ${m.share}`,
        intent: 'primary',
        available: m.sources.length > 1,
        reason:
          m.sources.length > 1
            ? null
            : t`${m.share} has one source; add an equivalent source to rank`,
        editor: { editor: 'rank', subject: m.id },
      }),
      facts: [
        fact('options', 'Options', [{ addr: m.options }]),
        fact(
          'credential',
          'Credential',
          m.credential ? [{ addr: m.credential }] : txt('None: NFS uses host access'),
        ),
        fact(
          'failover',
          'Failover',
          txt(m.failover ? 'On, down the ranked sources' : 'Off: stays on the first source'),
        ),
        ...(m.failover
          ? [
              fact(
                'failback',
                'Fail back',
                txt(
                  m.returnToPrimary
                    ? 'To the first source once it is live'
                    : 'Stays on the current source',
                ),
              ),
            ]
          : []),
        fact(
          'remount',
          'Remount',
          txt(m.aggression === 'safe' ? 'Waits for idle before a remount' : 'Remounts under load'),
        ),
      ],
      events: m.events.map(eventView),
      suggestions: m.suggestions.map(s => {
        const id = uid(`suggestion:${m.share.name}:${s.server.name}`);
        return {
          id,
          server: s.server,
          address: s.address,
          path: s.path,
          reason: s.reason,
          actions: [
            actions.define({
              id: `${id}:add`,
              label: 'Add as a source',
              ariaLabel: t`Add ${s.server} as a source of ${m.share}`,
              plan: () => ({
                tool: 'storage.share.route.create',
                title: t`Add ${s.server} as a source of ${m.share}`,
                summary: t`${s.server} becomes the last-ranked source of ${m.share} on every mount of the share`,
                risk: 'low',
                role: 'operator',
                changes: [
                  {
                    action: 'add',
                    provider: 'orca',
                    target: `${m.share.id}/routes`,
                    subject: t`share ${m.share}`,
                    summary: t`Source ${addr(`${s.address}:${s.path}`)}`,
                    after: t`${s.server}`,
                  },
                ],
                rollback: t`Rollback: remove ${s.server} as a source.`,
              }),
              apply: () => {
                for (const p of mounts.filter(x => x.share.id === m.share.id)) {
                  p.sources = [
                    ...p.sources,
                    {
                      id: uid(`source:${m.share.name}:${s.server.name}`),
                      server: s.server,
                      address: s.address,
                      path: s.path,
                      state: 'standby',
                      latencyMs: 2.2,
                      replication: null,
                    },
                  ];
                  p.suggestions = p.suggestions.filter(x => x.server.id !== s.server.id);
                }
                return t`${s.server} is a source of ${m.share}`;
              },
            }),
          ],
        };
      }),
      actions: mountActions(m),
    };
  }

  function conflictView(p: PairState, c: PairState['conflicts'][number]): ReplicationConflict {
    const [a, b] = p.endpoints;
    const file = addr(c.path);
    const keep = (side: 'both' | 0 | 1): AllowedAction => {
      const endpoint = side === 'both' ? null : p.endpoints[side];
      const other = side === 'both' ? null : p.endpoints[side === 0 ? 1 : 0];
      return actions.define({
        id: `${c.id}:keep:${String(side)}`,
        label: endpoint ? t`Keep ${endpoint.system}'s` : 'Keep both',
        ariaLabel: endpoint
          ? t`Keep ${endpoint.system} copy of ${file}`
          : t`Keep both copies of ${file}`,
        intent: endpoint ? 'destructive' : 'primary',
        plan: () => ({
          tool: 'storage.replication.conflict.resolve',
          title: endpoint ? t`Keep ${endpoint.system}'s ${file}` : t`Keep both copies of ${file}`,
          summary:
            endpoint && other
              ? t`${other.system}'s version of ${file} is overwritten by ${endpoint.system}'s`
              : t`${b?.system ?? SYSTEMS.maple}'s version is renamed beside the file on both sides; nothing is lost`,
          risk: endpoint ? 'destructive' : 'low',
          role: 'operator',
          changes:
            endpoint && other
              ? [
                  {
                    action: 'remove',
                    provider: p.engine,
                    target: `${p.id}/${c.id}/${other.system.id}`,
                    subject: t`${other.system} ${file}`,
                    summary: txt('Overwritten'),
                    before: txt(`${String(c.sizes[side === 0 ? 1 : 0])} bytes`),
                    after: txt(`${String(c.sizes[side === 0 ? 0 : 1])} bytes`),
                  },
                ]
              : [
                  {
                    action: 'add',
                    provider: p.engine,
                    target: `${p.id}/${c.id}`,
                    subject: t`${file}`,
                    summary: t`Adds ${addr(`${c.path}.sync-conflict`)} with ${b?.system ?? SYSTEMS.maple}'s version`,
                  },
                ],
          permanent:
            endpoint && other
              ? t`Permanent: ${other.system}'s version is not kept${p.settings['versioning'] === 'none' ? ' (versioning is off)' : ''}.`
              : null,
          rollback: endpoint ? null : txt('Rollback: delete the renamed copy.'),
        }),
        apply: () => {
          p.conflicts = p.conflicts.filter(x => x.id !== c.id);
          return endpoint ? t`Kept ${endpoint.system}'s ${file}` : t`Kept both copies of ${file}`;
        },
      });
    };
    return {
      id: c.id,
      path: c.path,
      versions: [a, b]
        .filter((e): e is EndpointState => e !== undefined)
        .map((e, i) => ({
          system: e.system,
          summary: t`${e.system}: ${bytes(c.sizes[i] ?? 0)}, changed here`,
          modifiedAt: c.modified[i] ?? 0,
        })),
      actions: [keep('both'), keep(0), keep(1)],
    };
  }

  function editReplicationAction(p: PairState | null): AllowedAction {
    return actions.define({
      id: `${p?.id ?? 'replication'}:edit`,
      label: p ? 'Edit' : 'Add replication',
      ariaLabel: p ? `Edit replication ${p.name}` : 'Add replication',
      editor: { editor: 'replication', subject: p?.id ?? null },
    });
  }

  function pairActions(p: PairState): AllowedAction[] {
    const standby = standbyOf(p);
    const state = pairState(p);
    const promoteReason =
      state === 'conflicts'
        ? t`Resolve the ${p.conflicts.length} conflicts first`
        : state === 'stalled' || state === 'behind'
          ? t`${standby?.system ?? SYSTEMS.maple} is ${Math.round(p.behindBytes / GB)} GB behind; promote after it catches up`
          : null;
    const placements = mounts.filter(m => m.share.name === p.name);
    const list: AllowedAction[] = [
      actions.define({
        id: `${p.id}:verify`,
        label: 'Verify',
        ariaLabel: `Verify ${p.name}`,
        plan: () => ({
          tool: 'storage.replication.verify',
          title: t`Verify ${p.name}`,
          summary: t`Compares checksums of every file on ${p.endpoints.map(e => e.system.name).join(' and ')}; nothing changes`,
          risk: 'low',
          role: 'operator',
          changes: p.endpoints.map(e => ({
            action: 'keep' as const,
            provider: p.engine,
            target: `${p.id}/${e.id}`,
            subject: t`${e.system}`,
            summary: txt('Read and checksum every file'),
          })),
        }),
        apply: () => {
          p.lastVerify = p.behindFiles
            ? t`just now: checksums match on 47,006 files; ${p.behindFiles} files are missing on ${standby?.system ?? SYSTEMS.maple}`
            : txt('just now: checksums match on every file');
          return p.lastVerify;
        },
      }),
      editReplicationAction(p),
      actions.define({
        id: `${p.id}:${p.paused ? 'resume' : 'pause'}`,
        label: p.paused ? 'Resume' : 'Pause',
        ariaLabel: `${p.paused ? 'Resume' : 'Pause'} ${p.name}`,
        plan: () => ({
          tool: `storage.replication.${p.paused ? 'resume' : 'pause'}`,
          title: t`${p.paused ? 'Resume' : 'Pause'} ${p.name}`,
          summary: p.paused
            ? txt('Sync starts again from where it stopped')
            : txt('Sync stops on every endpoint; mounts keep their current source'),
          risk: 'low',
          role: 'operator',
          changes: [
            {
              action: 'change',
              provider: p.engine,
              target: p.id,
              subject: txt(p.name),
              summary: txt('Sync'),
              before: txt(p.paused ? 'paused' : 'running'),
              after: txt(p.paused ? 'running' : 'paused'),
            },
          ],
        }),
        apply: () => {
          p.paused = !p.paused;
          return t`${p.name} is ${p.paused ? 'paused' : 'running'}`;
        },
      }),
    ];
    if (standby)
      list.push(
        actions.define({
          id: `${p.id}:promote`,
          label: t`Promote ${standby.system}`,
          ariaLabel: t`Promote ${standby.system} for ${p.name}`,
          available: promoteReason === null,
          reason: promoteReason,
          plan: () => ({
            tool: 'storage.replication.promote',
            title: t`Promote ${standby.system} to active for ${p.name}`,
            summary: t`${standby.system} becomes rank 1 for share ${p.name}, and every mount of it follows`,
            risk: 'high',
            role: 'admin',
            changes: [
              {
                action: 'change',
                provider: 'orca',
                target: `${p.id}/roles`,
                subject: t`share ${p.name}`,
                summary: t`${standby.system} becomes rank 1, ${activeOf(p)?.system ?? SYSTEMS.willow} rank 2`,
                before: t`${activeOf(p)?.system ?? SYSTEMS.willow} first`,
                after: t`${standby.system} first`,
              },
              ...placements.map(m => ({
                action: 'change' as const,
                provider: 'orca',
                target: m.id,
                subject: t`${m.host} ${addr(m.target)}`,
                summary: t`Remounts from ${standby.system} when idle`,
              })),
            ],
            rollback: t`Rollback: promote ${activeOf(p)?.system ?? SYSTEMS.willow} back to active.`,
          }),
          apply: () => {
            const active = activeOf(p);
            if (active) active.role = 'standby';
            standby.role = 'active';
            p.endpoints = [standby, ...p.endpoints.filter(e => e.id !== standby.id)];
            if (p.direction === 'one_way') p.source = standby.id;
            for (const m of placements) {
              m.sources = [...m.sources]
                .sort((x, y) =>
                  x.server.id === standby.system.id
                    ? -1
                    : y.server.id === standby.system.id
                      ? 1
                      : 0,
                )
                .map((s, i) => ({ ...s, state: i === 0 ? 'active' : 'standby' }));
              addEvent(
                m,
                'reordered',
                t`${standby.system} promoted to rank 1`,
                t`replication ${p.name} promoted ${standby.system}`,
              );
            }
            return t`${standby.system} is active for ${p.name}; ${placements.length} ${placements.length === 1 ? 'mount follows' : 'mounts follow'} it`;
          },
        }),
      );
    list.push(
      deleteAction(actions, {
        id: p.id,
        noun: 'replication',
        name: txt(p.name),
        provider: p.engine,
        tool: 'storage.replication.delete',
        keeps: txt('Sync stops; the files stay on every endpoint'),
        remove: () => {
          pairs.splice(pairs.indexOf(p), 1);
        },
      }),
    );
    return list;
  }

  function pairRemediation(p: PairState): RemediationView | null {
    const standby = standbyOf(p)?.system ?? SYSTEMS.maple;
    const state = pairState(p);
    if (state === 'conflicts') {
      const keepAll = actions.define({
        id: `${p.id}:keep-all`,
        label: t`Keep both copies of all ${p.conflicts.length}`,
        ariaLabel: t`Keep both copies of all ${p.conflicts.length} conflicting files in ${p.name}`,
        intent: 'primary',
        plan: () => ({
          tool: 'storage.replication.conflict.resolve',
          title: t`Keep both copies of ${p.conflicts.length} files in ${p.name}`,
          summary: txt('Each conflicting file keeps both versions side by side; nothing is lost'),
          risk: 'low',
          role: 'operator',
          changes: p.conflicts.map(c => ({
            action: 'add' as const,
            provider: p.engine,
            target: `${p.id}/${c.id}`,
            subject: t`${addr(c.path)}`,
            summary: t`Adds ${addr(`${c.path}.sync-conflict`)}`,
          })),
          rollback: txt('Rollback: delete the renamed copies.'),
        }),
        apply: () => {
          const count = p.conflicts.length;
          p.conflicts = [];
          return t`Kept both copies of ${count} files in ${p.name}`;
        },
      });
      const byPolicy = actions.define({
        id: `${p.id}:resolve-policy`,
        label: 'Resolve all by a rule',
        ariaLabel: t`Resolve all conflicts in ${p.name} by a rule`,
        intent: 'destructive',
        form: {
          title: t`Resolve all conflicts in ${p.name}`,
          fields: [
            field({
              id: 'policy',
              label: 'Rule',
              kind: 'select',
              value: '',
              required: true,
              options: [
                option('newest', 'The newest version wins'),
                option(
                  'active',
                  t`The active side (${activeOf(p)?.system ?? SYSTEMS.willow}) wins`,
                ),
              ],
            }),
          ],
        },
        plan: values => {
          const policy = text(values, 'policy');
          if (policy !== 'newest' && policy !== 'active')
            return fail(422, 'invalid', 'Choose a rule.', 'policy');
          return {
            tool: 'storage.replication.conflict.resolve',
            title: t`Resolve ${p.conflicts.length} conflicts in ${p.name}`,
            summary:
              policy === 'newest'
                ? txt('For each file the newer version overwrites the older one')
                : t`${activeOf(p)?.system ?? SYSTEMS.willow}'s version overwrites ${standby}'s`,
            risk: 'destructive',
            role: 'admin',
            changes: p.conflicts.map(c => {
              const winner = policy === 'active' ? 0 : c.modified[0] >= c.modified[1] ? 0 : 1;
              const loser = p.endpoints[winner === 0 ? 1 : 0]?.system ?? standby;
              return {
                action: 'remove' as const,
                provider: p.engine,
                target: `${p.id}/${c.id}`,
                subject: t`${loser} ${addr(c.path)}`,
                summary: t`Overwritten by ${p.endpoints[winner]?.system ?? standby}'s version`,
              };
            }),
            permanent: txt('Permanent: the overwritten versions are not kept.'),
          };
        },
        apply: () => {
          const count = p.conflicts.length;
          p.conflicts = [];
          return t`Resolved ${count} conflicts in ${p.name}`;
        },
      });
      return {
        id: `${p.id}:remedy`,
        health: 'warn',
        title: t`${p.name}: ${p.conflicts.length} files changed on both ${activeOf(p)?.system ?? SYSTEMS.willow} and ${standby}`,
        cause: txt(
          'Both sides edited the same files between syncs, so Syncthing kept neither change',
        ),
        actions: [keepAll, byPolicy],
      };
    }
    if (state === 'behind')
      return {
        id: `${p.id}:remedy`,
        health: 'warn',
        title: t`${p.name}: ${standby} is catching up, ${p.behindFiles} files left`,
        cause: txt('Syncing at 110 MB/s; about 6 minutes left. Promote waits until it is in sync.'),
        actions: [
          actions.define({
            id: `${p.id}:rescan`,
            label: 'Rescan',
            ariaLabel: t`Rescan ${p.name}`,
            plan: () => ({
              tool: 'storage.replication.rescan',
              title: t`Rescan ${p.name}`,
              summary: txt('Both sides rescan the folder for changes; nothing is written'),
              risk: 'low',
              role: 'operator',
              changes: p.endpoints.map(e => ({
                action: 'keep' as const,
                provider: p.engine,
                target: `${p.id}/${e.id}`,
                subject: t`${e.system}`,
                summary: txt('Rescan'),
              })),
            }),
            apply: () => t`${p.name} rescanned`,
          }),
          actions.define({
            id: `${p.id}:logs`,
            label: 'Open the logs',
            ariaLabel: t`Open the logs of ${p.name}`,
            link: { kind: 'logs', id: p.id },
          }),
        ],
      };
    if (state === 'stalled' && p.stalled)
      return {
        id: `${p.id}:remedy`,
        health: 'critical',
        title: t`${p.name}: ${standby} is ${p.behindFiles} files (${Math.round(p.behindBytes / GB)} GB) behind and stopped receiving 6 hours ago`,
        cause: p.stalled,
        actions: [
          actions.define({
            id: `${p.id}:repair`,
            label: t`Repair permissions on ${standby}`,
            intent: 'primary',
            plan: () => ({
              tool: 'storage.share.repair_permissions',
              title: t`Repair permissions on ${standby} ${addr('/tank/media/tv')}`,
              summary: txt('Sets the owner back to the sync user so the 212 files can be written'),
              risk: 'medium',
              role: 'admin',
              changes: [
                {
                  action: 'change',
                  provider: 'storage',
                  target: `${standby.id}/tank/media/tv`,
                  subject: t`${standby} ${addr('/tank/media/tv')}`,
                  summary: txt('Owner, recursively'),
                  before: txt('root:root'),
                  after: txt('syncthing:users'),
                },
              ],
              rollback: txt('Rollback: restore root:root.'),
            }),
            apply: () => {
              p.stalled = null;
              p.lastSyncAt = now();
              return t`${standby} receives ${p.name} again; ${p.behindFiles} files are catching up`;
            },
          }),
          actions.define({
            id: `${p.id}:restart`,
            label: 'Restart sync',
            ariaLabel: t`Restart sync of ${p.name}`,
            plan: () => ({
              tool: 'storage.replication.restart',
              title: t`Restart sync of ${p.name}`,
              summary: txt(
                'Restarts the Syncthing folder on both sides; files already synced stay',
              ),
              risk: 'low',
              role: 'operator',
              changes: p.endpoints.map(e => ({
                action: 'change' as const,
                provider: p.engine,
                target: `${p.id}/${e.id}`,
                subject: t`${e.system}`,
                summary: txt('Folder restarted'),
              })),
            }),
            apply: () => t`${p.name} restarted; the permission error remains`,
          }),
          actions.define({
            id: `${p.id}:rescan`,
            label: 'Rescan',
            ariaLabel: t`Rescan ${p.name}`,
            plan: () => ({
              tool: 'storage.replication.rescan',
              title: t`Rescan ${p.name}`,
              summary: txt('Both sides rescan the folder for changes; nothing is written'),
              risk: 'low',
              role: 'operator',
              changes: p.endpoints.map(e => ({
                action: 'keep' as const,
                provider: p.engine,
                target: `${p.id}/${e.id}`,
                subject: t`${e.system}`,
                summary: txt('Rescan'),
              })),
            }),
            apply: () => t`${p.name} rescanned`,
          }),
          actions.define({
            id: `${p.id}:logs`,
            label: 'Open the logs',
            ariaLabel: t`Open the logs of ${p.name}`,
            link: { kind: 'logs', id: p.id },
          }),
        ],
      };
    return null;
  }

  function pairView(p: PairState): ReplicationPair {
    const state = pairState(p);
    const standby = standbyOf(p)?.system ?? SYSTEMS.maple;
    const headline: Text =
      state === 'conflicts'
        ? t`${p.conflicts.length} conflicts · both sides changed the same files`
        : state === 'stalled'
          ? t`${standby} is ${p.behindFiles} files (${Math.round(p.behindBytes / GB)} GB) behind · stalled for 6 hours`
          : state === 'behind'
            ? t`${standby} is catching up · ${p.behindFiles} files left at 110 MB/s, about 6 minutes`
            : state === 'paused'
              ? txt('Paused · nothing syncs until it is resumed')
              : t`In sync · ${activeOf(p)?.system ?? SYSTEMS.willow} is active`;
    const policy = deletePolicies.find(d => d.value === p.deletes)?.label ?? txt('');
    return {
      id: p.id,
      name: p.name,
      title: pairTitle(p),
      kindLabel: `${ENGINES.find(e => e.engine === p.engine)?.label ?? p.engine} · ${p.direction === 'two_way' ? 'two-way' : 'one-way'}`,
      endpoints: p.endpoints.map(e => ({ id: e.id, system: e.system, roleLabel: ROLES[e.role] })),
      folders: p.folders.map(f => ({
        id: f.id,
        label: f.label,
        locations: f.locations.map(l => ({
          system: l.system,
          path: `${ROOTS.find(r => r.id === l.rootId)?.path ?? ''}${l.subpath ? `/${l.subpath}` : ''}`,
        })),
      })),
      ignores: p.ignores,
      status: REPLICATION[state],
      health: pairHealth(p),
      headline,
      facts: [
        fact(
          'last-sync',
          'Last sync',
          txt(
            state === 'stalled'
              ? '6 hours ago'
              : p.lastSyncAt > now() - 10 * MINUTE
                ? `${String(Math.round((now() - p.lastSyncAt) / MINUTE))} minutes ago`
                : '9 hours ago',
          ),
        ),
        fact('verified', 'Verified', p.lastVerify ?? txt('Never: run Verify to compare checksums')),
        fact('deletes', 'Deleted files', policy),
        fact(
          'serves',
          'Serves',
          txt(`${String(p.mountsServed)} ${p.mountsServed === 1 ? 'mount' : 'mounts'}`),
        ),
      ],
      remediation: pairRemediation(p),
      conflicts: p.conflicts.map(c => conflictView(p, c)),
      actions: pairActions(p),
    };
  }

  function specOf(p: PairState): ReplicationSpec {
    return {
      id: p.id,
      name: p.name,
      engine: p.engine,
      direction: p.direction,
      sourceSystemId: p.endpoints.find(e => e.id === p.source)?.system.id ?? null,
      endpoints: p.endpoints.map(e => ({ id: e.id, systemId: e.system.id })),
      folders: p.folders.map(f => ({
        id: f.id,
        label: f.label,
        locations: f.locations.map(l => ({
          systemId: l.system.id,
          rootId: l.rootId,
          subpath: l.subpath,
        })),
      })),
      ignores: [...p.ignores],
      deletes: p.deletes,
      settings: { ...p.settings },
      paused: p.paused,
    };
  }

  function validateSpec(spec: ReplicationSpec) {
    if (!spec.name.trim())
      return fail(422, 'invalid', 'Name the replication, such as books.', 'name');
    const engine = ENGINES.find(e => e.engine === spec.engine);
    if (!engine) return fail(422, 'invalid', 'Choose an engine.', 'engine');
    if (spec.endpoints.length < 2)
      return fail(422, 'invalid', 'A replication needs at least two endpoints.', 'endpoints');
    if (!engine.features.includes('multi_endpoint') && spec.endpoints.length > 2)
      return fail(
        422,
        'invalid',
        `${engine.label} replicates between exactly two endpoints.`,
        'endpoints',
      );
    if (spec.direction === 'two_way' && !engine.features.includes('two_way'))
      return fail(
        422,
        'invalid',
        `${engine.label} is one-way only; choose the side it sends from.`,
        'direction',
      );
    if (
      spec.direction === 'one_way' &&
      !spec.endpoints.some(e => e.systemId === spec.sourceSystemId)
    )
      return fail(422, 'invalid', 'Choose the side a one-way replication sends from.', 'direction');
    if (!spec.folders.length) return fail(422, 'invalid', 'Add at least one folder.', 'folders');
    for (const [f, folder] of spec.folders.entries())
      for (const [l, location] of folder.locations.entries()) {
        const rootView = ROOTS.find(
          r => r.id === location.rootId && r.system.id === location.systemId,
        );
        if (!rootView)
          return fail(
            422,
            'invalid',
            'Choose a share or root on this system.',
            `folders.${String(f)}.locations.${String(l)}`,
          );
        if (location.subpath.startsWith('/') || location.subpath.includes('..'))
          return fail(
            422,
            'invalid',
            'The path inside the root is relative, such as tv/shows.',
            `folders.${String(f)}.locations.${String(l)}`,
          );
      }
    if (spec.ignores.some(pattern => !pattern.trim()))
      return fail(
        422,
        'invalid',
        'Remove the empty ignore pattern or fill it in, such as *.tmp.',
        'ignores',
      );
    const rescan = spec.settings['rescanSeconds'];
    if (
      spec.engine === 'syncthing' &&
      (typeof rescan !== 'number' || rescan < 60 || rescan > 86_400)
    )
      return fail(
        422,
        'invalid',
        'The rescan interval is from 60 to 86,400 seconds.',
        'rescanSeconds',
      );
    return null;
  }

  function replicationPlan(spec: ReplicationSpec) {
    const problem = validateSpec(spec);
    if (problem) return problem;
    const current = pairs.find(p => p.id === spec.id) ?? null;
    const sys = (id: Uuid | null) => storageSystems.find(s => s.id === id) ?? SYSTEMS.willow;
    const pathOf = (l: { systemId: Uuid; rootId: Uuid; subpath: string }) =>
      addr(`${ROOTS.find(r => r.id === l.rootId)?.path ?? ''}${l.subpath ? `/${l.subpath}` : ''}`);
    const changes: ChangeDraft[] = [];
    const engineLabel = ENGINES.find(e => e.engine === spec.engine)?.label ?? spec.engine;
    if (!current) {
      changes.push({
        action: 'add',
        provider: spec.engine,
        target: `replication/${spec.name}`,
        subject: txt(spec.name),
        summary: t`New ${engineLabel} replication between ${spec.endpoints.map(e => sys(e.systemId).name).join(' and ')}`,
      });
    } else {
      const before = specOf(current);
      if (before.direction !== spec.direction || before.sourceSystemId !== spec.sourceSystemId) {
        const from = spec.direction === 'one_way' ? sys(spec.sourceSystemId) : null;
        const others = spec.endpoints
          .filter(e => e.systemId !== spec.sourceSystemId)
          .map(e => sys(e.systemId));
        changes.push({
          action: 'change',
          provider: spec.engine,
          target: `${current.id}/direction`,
          subject: txt(current.name),
          summary: from
            ? t`One-way from ${from}: ${others.map(o => o.name).join(', ')} stops sending and receives only`
            : txt('Two-way: every side sends and receives'),
          before: txt(
            before.direction === 'two_way'
              ? 'two-way'
              : `one-way from ${sys(before.sourceSystemId).name}`,
          ),
          after: txt(from ? `one-way from ${from.name}` : 'two-way'),
        });
        if (from && current.conflicts.length)
          changes.push({
            action: 'remove',
            provider: spec.engine,
            target: `${current.id}/conflicts`,
            subject: t`${current.conflicts.length} conflicting files`,
            summary: t`${others.map(o => o.name).join(', ')} take ${from}'s version of the ${current.conflicts.length} files that differ now`,
          });
        if (from)
          changes.push({
            action: 'keep',
            provider: spec.engine,
            target: `${current.id}/extra`,
            subject: txt('Files only on the receiving side'),
            summary:
              spec.deletes === 'mirror'
                ? t`Deleted to match ${from}`
                : t`Kept; ${from} does not delete them`,
          });
      }
      for (const folder of spec.folders) {
        const old = current.folders.find(f => f.id === folder.id);
        if (!old)
          changes.push({
            action: 'add',
            provider: spec.engine,
            target: `${current.id}/folders/${folder.label}`,
            subject: t`folder ${folder.label}`,
            summary: t`Syncs ${folder.locations.map(l => `${sys(l.systemId).name} ${pathOf(l).addr}`).join(' with ')}`,
          });
      }
      for (const old of current.folders)
        if (!spec.folders.some(f => f.id === old.id))
          changes.push({
            action: 'remove',
            provider: spec.engine,
            target: `${current.id}/folders/${old.label}`,
            subject: t`folder ${old.label}`,
            summary: txt('Stops syncing; the files are kept on every side'),
          });
      const added = spec.ignores.filter(i => !before.ignores.includes(i));
      const removed = before.ignores.filter(i => !spec.ignores.includes(i));
      if (added.length || removed.length)
        changes.push({
          action: 'change',
          provider: spec.engine,
          target: `${current.id}/ignores`,
          subject: txt('Ignore patterns'),
          summary: txt(
            [
              added.length ? `Adds ${added.join(', ')}` : '',
              removed.length ? `removes ${removed.join(', ')}` : '',
            ]
              .filter(Boolean)
              .join('; '),
          ),
          before: txt(before.ignores.join(', ') || 'none'),
          after: txt(spec.ignores.join(', ') || 'none'),
        });
      if (before.deletes !== spec.deletes)
        changes.push({
          action: spec.deletes === 'mirror' ? 'remove' : 'change',
          provider: spec.engine,
          target: `${current.id}/deletes`,
          subject: txt('Deleted files'),
          summary:
            spec.deletes === 'mirror'
              ? txt('A file deleted on one side is deleted on the other')
              : txt('Deleted files are kept on the other side'),
          before: deletePolicies.find(d => d.value === before.deletes)?.label ?? null,
          after: deletePolicies.find(d => d.value === spec.deletes)?.label ?? null,
        });
      for (const e of spec.endpoints)
        if (!before.endpoints.some(x => x.systemId === e.systemId))
          changes.push({
            action: 'add',
            provider: spec.engine,
            target: `${current.id}/endpoints/${e.systemId}`,
            subject: t`${sys(e.systemId)}`,
            summary: txt('Joins as a replica and receives a full copy'),
          });
      for (const e of before.endpoints)
        if (!spec.endpoints.some(x => x.systemId === e.systemId))
          changes.push({
            action: 'remove',
            provider: spec.engine,
            target: `${current.id}/endpoints/${e.systemId}`,
            subject: t`${sys(e.systemId)}`,
            summary: txt('Leaves the pair; its copy is kept but no longer synced'),
          });
      for (const [key, value] of Object.entries(spec.settings))
        if (before.settings[key] !== value)
          changes.push({
            action: 'change',
            provider: spec.engine,
            target: `${current.id}/settings/${key}`,
            subject: txt(
              ENGINES.find(e => e.engine === spec.engine)?.settings.find(s => s.id === key)
                ?.label ?? key,
            ),
            summary: txt('Provider setting'),
            before: txt(display(before.settings[key] ?? 'unset')),
            after: txt(display(value)),
          });
      if (before.paused !== spec.paused)
        changes.push({
          action: 'change',
          provider: spec.engine,
          target: `${current.id}/paused`,
          subject: txt(current.name),
          summary: txt('Sync'),
          before: txt(before.paused ? 'paused' : 'running'),
          after: txt(spec.paused ? 'paused' : 'running'),
        });
      if (!changes.length) return fail(422, 'invalid', 'Change at least one setting to preview.');
    }
    const mirror = spec.deletes === 'mirror' && current?.deletes !== 'mirror';
    const direction =
      current !== null &&
      (current.direction !== spec.direction ||
        specOf(current).sourceSystemId !== spec.sourceSystemId);
    return plans.add(
      {
        tool: 'storage.replication.plan',
        title: current ? t`Change replication ${current.name}` : t`Add replication ${spec.name}`,
        summary: t`${changes.length} changes on ${engineLabel}`,
        risk: mirror ? 'destructive' : direction ? 'high' : 'medium',
        role: 'admin',
        changes,
        ...(mirror
          ? {
              confirmation: {
                kind: 'typed' as const,
                phrase: `replication/${spec.name}`,
                prompt: txt('Type the replication path to confirm:'),
              },
              permanent: txt('Permanent: files deleted on one side are deleted on the other.'),
            }
          : {}),
        rollback: mirror
          ? null
          : txt('Rollback: the previous settings are restored; synced files stay.'),
      },
      () => {
        const target: PairState = current ?? {
          id: uid(`replication:${spec.name}`),
          name: spec.name,
          engine: spec.engine,
          direction: spec.direction,
          source: null,
          endpoints: [],
          folders: [],
          ignores: [],
          deletes: spec.deletes,
          settings: {},
          paused: false,
          behindFiles: 0,
          behindBytes: 0,
          lastSyncAt: now(),
          stalled: null,
          conflicts: [],
          lastVerify: null,
          mountsServed: 0,
        };
        target.name = spec.name.trim();
        target.engine = spec.engine;
        target.direction = spec.direction;
        target.endpoints = spec.endpoints.map((e, i) => {
          const existing = target.endpoints.find(x => x.system.id === e.systemId);
          return (
            existing ?? {
              id: uid(`endpoint:${spec.name}:${e.systemId}`),
              system: sys(e.systemId),
              role: i === 0 ? 'active' : 'replica',
            }
          );
        });
        target.source =
          spec.direction === 'one_way'
            ? (target.endpoints.find(e => e.system.id === spec.sourceSystemId)?.id ?? null)
            : null;
        if (spec.direction === 'one_way') {
          for (const e of target.endpoints)
            e.role = e.system.id === spec.sourceSystemId ? 'active' : 'standby';
          target.endpoints.sort((a, b) => (a.role === 'active' ? -1 : b.role === 'active' ? 1 : 0));
          target.conflicts = [];
        }
        target.folders = spec.folders.map(f => ({
          id: f.id ?? uid(`folder:${spec.name}:${f.label}`),
          label: f.label.trim(),
          locations: f.locations.map(l => ({
            system: sys(l.systemId),
            rootId: l.rootId,
            subpath: l.subpath.trim(),
          })),
        }));
        target.ignores = spec.ignores.map(i => i.trim());
        target.deletes = spec.deletes;
        target.settings = Object.fromEntries(
          Object.entries(spec.settings).filter(
            (e): e is [string, string | number | boolean] => !Array.isArray(e[1]),
          ),
        );
        target.paused = spec.paused;
        if (!current) pairs.push(target);
        return current
          ? t`${target.name} is updated on ${engineLabel}`
          : t`${target.name} replicates on ${engineLabel}`;
      },
    );
  }

  const editorOf = (p: PairState | null): ReplicationEditor => ({
    title: p ? t`Edit replication ${p.name}` : txt('Add replication'),
    spec: p
      ? specOf(p)
      : {
          id: null,
          name: '',
          engine: 'syncthing',
          direction: 'two_way',
          sourceSystemId: null,
          endpoints: [],
          folders: [],
          ignores: [],
          deletes: 'keep_on_target',
          settings: { rescanSeconds: 3600, versioning: 'none', ignorePerms: false },
          paused: false,
        },
    engines: ENGINES,
    systems: storageSystems,
    roots: ROOTS,
    deletePolicies,
  });

  const attentionFor = (system: Uuid | null): Attention[] => {
    const items: Attention[] = [];
    const target = (kind: Target['kind'], id: Uuid | null): Target => ({ kind, id });
    for (const d of disks) {
      const r = diskRemediation(d);
      if (r && inScope(system, d.system.id))
        items.push({ ...r, target: target('disks', d.system.id) });
    }
    for (const m of mounts) {
      const r = mountRemediation(m);
      if (r && inScope(system, m.host.id)) items.push({ ...r, target: target('mount', m.id) });
    }
    for (const p of pairs) {
      const r = pairRemediation(p);
      if (r && inScope(system, ...p.endpoints.map(e => e.system.id)))
        items.push({ ...r, target: target('replication', p.id) });
    }
    return items;
  };

  const attentionHeadline = (count: number, fallback: string): Text =>
    count ? txt(needAttention(count)) : txt(fallback);

  const systemRow = (system: Ref): StorageSystemRow => {
    const ds = disks.filter(d => d.system.id === system.id);
    const ms = mounts.filter(m => m.host.id === system.id);
    const ps = pairs.filter(p => p.endpoints.some(e => e.system.id === system.id));
    const attention = attentionFor(system.id);
    return {
      system,
      health: worst([...ds.map(diskHealth), ...ms.map(mountOverall), ...ps.map(pairHealth)]),
      usage: usageOf(ds),
      summary: txt(
        `${PLATFORMS[platformOf[system.id] ?? 'linux']} · ${String(ds.length)} disks · ${String(ms.length)} mounts · ${String(ps.length)} replications`,
      ),
      headline: attention[0]?.title ?? txt('Healthy'),
    };
  };

  api.addMount = (shareRef, host, target, consumer, path) => {
    const like = mounts.find(m => m.share.id === shareRef.id);
    const existing = mounts.find(m => m.share.id === shareRef.id && m.host.id === host.id);
    const context: ContextState = {
      id: uid(`context:${shareRef.name}:${consumer.name}`),
      kind: 'lxc',
      consumer,
      path,
      live: true,
      detail: txt('Bind mount from the host mount'),
    };
    if (existing) {
      existing.contexts.push(context);
      return;
    }
    mounts.push({
      id: uid(`mount:${shareRef.name}:${host.name}`),
      share: shareRef,
      host,
      target,
      protocol: 'nfs4',
      health: 'ok',
      sources: like?.sources.map(x => ({ ...x })) ?? [
        {
          id: uid(`source:${shareRef.name}:willow`),
          server: SYSTEMS.willow,
          address: willowAddr,
          path: `/mnt/user/${shareRef.name}`,
          state: 'active',
          latencyMs: 1.9,
          replication: t`Syncthing with ${SYSTEMS.maple}`,
        },
      ],
      contexts: [
        {
          id: uid(`context:${shareRef.name}:${host.name}`),
          kind: 'host',
          consumer: host,
          path: target,
          live: true,
          detail: txt(`systemd mount unit mnt-${shareRef.name}.mount`),
        },
        context,
      ],
      options: 'hard,timeo=600',
      credential: null,
      failover: true,
      returnToPrimary: true,
      aggression: 'safe',
      events: [],
      suggestions: [],
      candidates: [],
      writeCause: null,
    });
  };
  api.mountsOf = consumerId =>
    mounts.filter(m => m.contexts.some(c => c.consumer.id === consumerId)).map(summaryOf);

  return {
    'storage.overview'({ scopeId: systemId }) {
      const rows = storageSystems.filter(s => inScope(systemId, s.id)).map(systemRow);
      const ds = disks.filter(d => inScope(systemId, d.system.id));
      const ms = mounts.filter(m => inScope(systemId, m.host.id));
      const ps = pairs.filter(p => inScope(systemId, ...p.endpoints.map(e => e.system.id)));
      const attention = attentionFor(systemId);
      const used = ds.reduce((sum, d) => sum + (d.usedBytes ?? 0), 0);
      const total = ds.reduce((sum, d) => sum + d.sizeBytes, 0);
      const fmt = (bytes: number) => `${(bytes / TB).toFixed(1)} TB`;
      const warnDisks = ds.filter(d => diskHealth(d) !== 'ok').length;
      const warnMounts = ms.filter(m => mountOverall(m) !== 'ok').length;
      const warnPairs = ps.filter(p => pairHealth(p) !== 'ok').length;
      return {
        ...framing('Storage', systemId),
        health: worst(attention.map(a => a.health)),
        headline: attentionHeadline(attention.length, 'All storage is healthy'),
        tiles: [
          {
            id: 'capacity',
            label: 'Capacity',
            value: txt(`${fmt(used)} of ${fmt(total)}`),
            health: 'ok',
            target: null,
          },
          {
            id: 'disks',
            label: 'Disks',
            value: txt(`${String(ds.length)} · ${String(warnDisks)} warning`),
            health: worst(ds.map(diskHealth)),
            target: { kind: 'disks', id: systemId },
          },
          {
            id: 'mounts',
            label: 'Mounts',
            value: txt(`${String(ms.length)} · ${needAttention(warnMounts)}`),
            health: worst(ms.map(mountOverall)),
            target: { kind: 'mounts', id: systemId },
          },
          {
            id: 'replication',
            label: 'Replication',
            value: txt(`${String(ps.length)} pairs · ${needAttention(warnPairs)}`),
            health: worst(ps.map(pairHealth)),
            target: { kind: 'replication', id: null },
          },
        ],
        attention,
        systems: rows,
        flows:
          systemId === null || rows.length
            ? [
                {
                  id: uid('flow:media-frigg'),
                  nodes: [
                    t`${SYSTEMS.willow} array (5 disks + parity)`,
                    t`share ${SHARES.media}`,
                    t`${SYSTEMS.frigg} ${addr('/mnt/media')}`,
                    t`${GUESTS.jellyfin} (LXC)`,
                  ],
                },
                {
                  id: uid('flow:media-baldur'),
                  nodes: [
                    t`${SYSTEMS.maple} tank (raidz2)`,
                    t`share ${SHARES.media} (replica)`,
                    t`${SYSTEMS.baldur} ${addr('/mnt/media')}`,
                    t`${GUESTS.plex} and ${GUESTS.sonarr} (Docker)`,
                  ],
                },
                {
                  id: uid('flow:books-baldur'),
                  nodes: [
                    t`${SYSTEMS.willow} array`,
                    t`share ${SHARES.books}`,
                    t`${SYSTEMS.baldur} ${addr('/mnt/books')}`,
                    t`${GUESTS.calibre} (Docker)`,
                  ],
                },
              ]
            : [],
        usage: rows.map(r => ({
          id: r.system.id,
          label: [{ ref: r.system }],
          value: r.usage.percent,
          tone: r.usage.percent >= 90 ? ('error' as const) : ('success' as const),
          target: { kind: 'storage' as const, id: r.system.id },
        })),
        history: [],
        flowNote: txt(
          'Disks hold shares, hosts mount shares, and mounts feed LXCs, VMs and containers.',
        ),
      };
    },
    'storage.disk.list'({ scopeId: systemId }) {
      const ds = disks.filter(d => inScope(systemId, d.system.id));
      const warn = ds.filter(d => diskHealth(d) !== 'ok').length;
      const attention = attentionFor(systemId).filter(a => a.target.kind === 'disks');
      return {
        ...framing('Disks', systemId),
        health: worst(ds.map(diskHealth)),
        headline: txt(
          warn
            ? `${String(ds.length)} disks · ${needAttention(warn)}`
            : `${String(ds.length)} disks · all healthy`,
        ),
        attention,
        groups: storageSystems
          .map(system => ({
            system,
            disks: ds.filter(d => d.system.id === system.id).map(diskView),
          }))
          .filter(group => group.disks.length),
      };
    },
    'storage.mount.summary'({ scopeId: systemId }) {
      const ms = mounts.filter(m => inScope(systemId, m.host.id));
      const attention = attentionFor(systemId).filter(a => a.target.kind === 'mount');
      return {
        ...framing('Mounts', systemId),
        health: worst(ms.map(mountOverall)),
        headline: txt(
          attention.length
            ? `${String(ms.length)} mounts · ${needAttention(attention.length)}`
            : `${String(ms.length)} mounts · all on their first-ranked source`,
        ),
        attention,
        mounts: ms.map(summaryOf),
        actions: [
          createAction(actions, {
            id: 'mounts',
            noun: 'mount',
            label: 'Add a mount',
            provider: 'orca',
            tool: 'storage.mount.create',
            fields: [
              field({
                id: 'share',
                label: 'Share',
                kind: 'select',
                value: '',
                required: true,
                options: Object.values(SHARES).map(s => option(s.id, s.name)),
              }),
              field({
                id: 'host',
                label: 'Host',
                kind: 'select',
                value: '',
                required: true,
                options: storageSystems.map(s => option(s.id, s.name)),
              }),
              field({
                id: 'target',
                label: 'Mount at',
                kind: 'text',
                value: '',
                required: true,
                masked: true,
                help: txt('An absolute path, such as /mnt/media'),
              }),
            ],
            validate: values =>
              text(values, 'target').startsWith('/')
                ? null
                : fail(422, 'invalid', 'Mount at an absolute path, such as /mnt/media.', 'target'),
            describe: values =>
              t`${Object.values(SHARES).find(s => s.id === text(values, 'share')) ?? SHARES.media} on ${storageSystems.find(s => s.id === text(values, 'host')) ?? SYSTEMS.frigg}`,
            create: values => {
              const s =
                Object.values(SHARES).find(x => x.id === text(values, 'share')) ?? SHARES.media;
              const host = storageSystems.find(x => x.id === text(values, 'host')) ?? SYSTEMS.frigg;
              mounts.push({
                id: uid(`mount:${s.name}:${host.name}`),
                share: s,
                host,
                target: text(values, 'target'),
                protocol: 'nfs4',
                health: 'ok',
                sources: mounts.find(m => m.share.id === s.id)?.sources.map(x => ({ ...x })) ?? [],
                contexts: [],
                options: 'hard',
                credential: null,
                failover: true,
                returnToPrimary: true,
                aggression: 'safe',
                events: [],
                suggestions: [],
                candidates: [],
                writeCause: null,
              });
            },
          }),
        ],
      };
    },
    'storage.mount.view'({ mountId }) {
      const m = mounts.find(x => x.id === mountId);
      return m ? mountDetail(m) : missing('mount');
    },
    'storage.mount.rank'({ mountId, order }) {
      const m = mounts.find(x => x.id === mountId);
      if (!m) return missing('mount');
      const ids = m.sources.map(s => s.id);
      if (order.length !== ids.length || !order.every(id => ids.includes(id)))
        return fail(422, 'invalid', 'The order must list every source of the share once.', 'order');
      const placements = mounts.filter(x => x.share.id === m.share.id);
      const ranked = order.map((id, i) => ({
        source: m.sources.find(s => s.id === id),
        rank: i + 1,
        before: ids.indexOf(id) + 1,
      }));
      const first = ranked[0]?.source;
      return plans.add(
        {
          tool: 'storage.mount.rank',
          title: t`Rank the sources of share ${m.share}`,
          summary: t`${placements.length} mounts of share ${m.share} follow the new order`,
          risk: 'medium',
          role: 'operator',
          changes: [
            ...ranked
              .filter(r => r.rank !== r.before && r.source)
              .map(r => ({
                action: 'change' as const,
                provider: 'orca',
                group: 'Share',
                target: `${m.share.id}/rank/${r.source?.id ?? ''}`,
                subject: t`share ${m.share}`,
                summary: t`${r.source?.server ?? SYSTEMS.willow} becomes rank ${r.rank}`,
                before: txt(`rank ${String(r.before)}`),
                after: txt(`rank ${String(r.rank)}`),
              })),
            ...placements.map(p => ({
              action: 'change' as const,
              provider: 'orca',
              group: 'Mounts',
              target: p.id,
              subject: t`${p.host} ${addr(p.target)}`,
              summary:
                p.aggression === 'safe'
                  ? txt('Remounts from the new first source when the mount is idle')
                  : txt('Remounts from the new first source now'),
              before: activeSource(p) ? t`${activeSource(p)?.server ?? SYSTEMS.willow}` : null,
              after: first ? t`${first.server}` : null,
            })),
          ],
          rollback: txt('Rollback: rank the sources back in their previous order.'),
        },
        () => {
          for (const p of placements) {
            p.sources = order
              .map(id => p.sources.find(x => x.id === id))
              .filter((s): s is SourceState => s !== undefined);
            addEvent(
              p,
              'reordered',
              t`Ranked ${ranked.map(r => r.source?.server.name ?? '').join(', ')}`,
              t`operator ranked the sources of share ${m.share}`,
            );
          }
          return t`Ranked ${ranked.map(r => r.source?.server.name ?? '').join(' then ')} for share ${m.share} on ${placements.length} mounts`;
        },
      );
    },
    'storage.mount.probe'({ mountId, sourceId }) {
      const m = mounts.find(x => x.id === mountId);
      const s = m?.sources.find(x => x.id === sourceId);
      if (!m || !s) return missing('source');
      const write = m.health !== 'write_denied';
      return {
        sourceId,
        status: write
          ? { label: 'read and write', tone: 'success' }
          : { label: 'writes denied', tone: 'warning' },
        latencyMs: s.latencyMs,
        detail: write
          ? t`${s.server} answers in ${String(s.latencyMs ?? 0)} ms · read and write work`
          : t`${s.server} answers · reads work · writes are denied (owner root:root)`,
      };
    },
    'storage.replication.summary'({ scopeId: systemId }) {
      const ps = pairs.filter(p => inScope(systemId, ...p.endpoints.map(e => e.system.id)));
      const attention = attentionFor(systemId).filter(a => a.target.kind === 'replication');
      return {
        ...framing('Replication', systemId),
        health: worst(ps.map(pairHealth)),
        headline: txt(
          attention.length
            ? `${String(ps.length)} pairs · ${needAttention(attention.length)}`
            : `${String(ps.length)} pairs · all in sync`,
        ),
        attention,
        pairs: ps.map(pairView),
        actions: [editReplicationAction(null)],
      };
    },
    'storage.replication.editor'({ pairId }) {
      if (pairId === null) return editorOf(null);
      const p = pairs.find(x => x.id === pairId);
      return p ? editorOf(p) : missing('replication');
    },
    'storage.replication.plan'({ spec }) {
      return replicationPlan(spec);
    },
  };
}

export function storageLogs(subjectId: Uuid, now: number): LogView | null {
  if (subjectId !== uid('replication:media')) return null;
  const line = (n: number, ago: number, level: 'info' | 'warn' | 'error', body: Text) => ({
    id: uid(`log:media:${String(n)}`),
    at: now - ago * MINUTE,
    level,
    text: body,
  });
  return {
    subject: ref(subjectId, 'replication', 'media'),
    title: txt('Logs of replication media'),
    lines: [
      line(
        1,
        5,
        'error',
        t`${SYSTEMS.maple}: pull ${addr('/tank/media/tv/Severance/S02E01.mkv')}: permission denied`,
      ),
      line(
        2,
        6 * 60,
        'error',
        t`${SYSTEMS.maple}: 212 files failed: permission denied under ${addr('/tank/media/tv')}`,
      ),
      line(
        3,
        6 * 60 + 2,
        'warn',
        t`${SYSTEMS.maple}: owner of ${addr('/tank/media/tv')} changed to root:root`,
      ),
      line(4, 7 * 60, 'info', t`${SYSTEMS.willow} → ${SYSTEMS.maple}: synced 310 files (9 GB)`),
    ],
  };
}
