import type { Target } from '$lib/design/links';
import type {
  BackupTarget,
  CatalogPlugin,
  Connection,
  Group,
  Job,
  LogLine,
  Person,
  ServiceType,
  DesignData,
  Disk,
  HistoryEvent,
  Library,
  MediaItem,
  NodeKind,
  PluginInstall,
  Route,
  Service,
  Setting,
  Share,
  Status,
  Stream,
  System,
  Update,
  Usage,
  UserNotification,
} from '$lib/design/types';

export const ADMIN_USER = 'admin-1';
export const MEMBER_USER = 'member-1';

const uuid = (n: number) => `0193a6f0-0000-7000-8000-${n.toString().padStart(12, '0')}`;

export const ADMIN_ID = uuid(301);
export const MEMBER_ID = uuid(302);
const MEMBER_2_ID = uuid(303);
const MEMBER_3_ID = uuid(304);

export const IDS = {
  gateway: uuid(101),
  switch: uuid(102),
  node1: uuid(1),
  nas1: uuid(2),
  workstation1: uuid(4),
  laptop1: uuid(5),
  node2: uuid(6),
  ctMedia: uuid(11),
  ctArr: uuid(12),
  vmHome: uuid(13),
  ctTools: uuid(14),
  groupFamily: uuid(401),
  groupFriends: uuid(402),
  groupAdmins: uuid(403),
  media1: uuid(201),
  tv1: uuid(202),
  movies1: uuid(203),
  downloads1: uuid(204),
  home1: uuid(205),
  git1: uuid(206),
  books1: uuid(207),
  photos1: uuid(208),
  backup1: uuid(209),
  dns1: uuid(210),
  music1: uuid(211),
};

const usage = (cpu: number, mem: number, disk: number): Usage => ({ cpu, mem, disk });

const route = (name: string, url: string, via: string, reachable = true): Route => ({
  name,
  url,
  via,
  reachable,
});

const backup = (
  id: string,
  name: string,
  destination: string,
  schedule: string,
  retention: string,
  lastRun: string,
  status: Status = 'Healthy',
): BackupTarget => ({ id, name, destination, schedule, retention, lastRun, status, state: 'idle' });

const update = (id: string, name: string, from: string, to: string): Update => ({
  id,
  name,
  from,
  to,
  state: 'available',
});

const plugin = (
  id: string,
  name: string,
  version: string,
  channel: PluginInstall['channel'],
  tools = 12,
  update: string | null = null,
  reason = '',
): PluginInstall => ({
  id,
  name,
  icon: id,
  version,
  channel,
  loaded: reason === '',
  tools,
  update,
  reason,
});

const settings = (name: string, address: string): Setting[] => [
  { key: 'name', label: 'Display name', value: name },
  { key: 'address', label: 'Address', value: address },
  { key: 'fqdn', label: 'Hostname', value: `${name}.example.internal` },
  { key: 'timezone', label: 'Time zone', value: 'UTC' },
  { key: 'maintenance', label: 'Maintenance window', value: 'Sun 03:00–05:00' },
];

const history = (name: string): HistoryEvent[] => [
  { at: 'Today 03:12', text: `Nightly backup of ${name} verified`, status: 'Healthy' },
  { at: 'Yesterday 18:40', text: 'orca updated to 0.42.0', status: 'Info' },
  { at: 'Dec 12 09:05', text: 'Disk scrub finished, no errors', status: 'Healthy' },
  { at: 'Dec 10 22:17', text: 'Memory above 85% for 12 minutes', status: 'Warning' },
  { at: 'Dec 08 11:30', text: `${name} rebooted after kernel update`, status: 'Info' },
];

interface SystemSeed {
  id: string;
  name: string;
  kind: NodeKind;
  icon: string;
  os: string;
  parent: string | null;
  octet: number;
  usage: Usage;
  status?: Status;
  uptime?: string;
  cpuModel?: string;
  memGb?: number;
  disks?: Disk[];
  shares?: Share[];
  plugins?: PluginInstall[];
  backups?: BackupTarget[];
  updates?: Update[];
}

function system(seed: SystemSeed): System {
  const address = `192.0.2.${String(seed.octet)}`;
  return {
    id: seed.id,
    name: seed.name,
    kind: seed.kind,
    icon: seed.icon,
    os: seed.os,
    status: seed.status ?? 'Healthy',
    uptime: seed.uptime ?? 'up 41 days',
    address,
    fqdn: `${seed.name}.example.internal`,
    parent: seed.parent,
    usage: seed.usage,
    cpuModel: seed.cpuModel ?? '4 vCPU',
    memGb: seed.memGb ?? 8,
    updates: seed.updates ?? [],
    disks: seed.disks ?? [{ name: 'root', model: 'virtual disk', sizeGb: 64, usedPct: seed.usage.disk, status: 'Healthy' }],
    shares: seed.shares ?? [],
    plugins: seed.plugins ?? [],
    settings: settings(seed.name, address),
    backups: seed.backups ?? [
      backup(`${seed.name}-nightly`, 'Nightly', 'nas-1 · backups', 'Daily 03:00', 'Keep 7 daily', 'Today 03:00'),
    ],
    routes: [
      route('orca', `https://${seed.name}.example.internal:12000`, 'LAN'),
      route('SSH', `ssh://${address}`, 'LAN'),
    ],
    history: history(seed.name),
  };
}

const systems: System[] = [
  system({
    id: IDS.gateway,
    name: 'gateway-1',
    kind: 'gateway',
    icon: 'opnsense',
    os: 'OPNsense 24.7',
    parent: null,
    octet: 1,
    usage: usage(6, 31, 22),
    cpuModel: '4 cores',
  }),
  system({
    id: IDS.switch,
    name: 'switch-1',
    kind: 'switch',
    icon: 'unifi',
    os: 'UniFi switch · 24 ports',
    parent: IDS.gateway,
    octet: 2,
    usage: usage(3, 40, 10),
  }),
  system({
    id: IDS.node1,
    name: 'node-1',
    kind: 'host',
    icon: 'proxmox',
    os: 'Proxmox VE 8.3',
    parent: IDS.switch,
    octet: 10,
    usage: usage(18, 59, 61),
    cpuModel: 'Intel Core i7-12700 · 20 threads',
    memGb: 64,
    updates: [
      update('orca', 'orca', '0.42.0', '0.43.0'),
      update('pve-kernel', 'Proxmox kernel', '6.8.12-4', '6.8.12-5'),
      update('packages', '14 Debian packages', '—', 'security'),
    ],
    disks: [
      { name: 'nvme0n1', model: '2 TB NVMe · ZFS mirror', sizeGb: 2000, usedPct: 61, status: 'Healthy' },
      { name: 'nvme1n1', model: '2 TB NVMe · ZFS mirror', sizeGb: 2000, usedPct: 61, status: 'Healthy' },
      { name: 'sda', model: '8 TB HDD · scratch', sizeGb: 8000, usedPct: 88, status: 'Warning' },
    ],
    shares: [
      { id: 'node1-iso', name: 'iso', protocol: 'nfs', path: '/var/lib/vz/template/iso', sizeGb: 200, usedPct: 34, tags: ['node-2'] },
    ],
    plugins: [
      plugin('proxmox', 'Proxmox', '1.8.0', 'stable', 24, '1.9.0'),
      plugin('docker', 'Docker', '2.1.3', 'stable'),
      plugin('plex', 'Plex', '0.9.2', 'beta', 0, null, 'library path not found'),
      plugin('pbs', 'Backup server', '1.2.0', 'stable'),
    ],
    backups: [
      backup('node1-weekly', 'Weekly systems', 'nas-1 · backups', 'Sun 04:00', 'Keep 4 weekly', 'Sun 04:00'),
      backup('node1-offsite', 'Offsite copy', 's3 · offsite.example.internal', 'Daily 05:00', 'Keep 30 daily', 'Yesterday 05:00', 'Failed'),
      backup('node1-config', 'Config snapshot', 'node-1 · local', 'Hourly', 'Keep 24 hourly', '12 min ago'),
    ],
  }),
  system({
    id: IDS.ctMedia,
    name: 'ct-media',
    kind: 'lxc',
    icon: 'docker',
    os: 'LXC · Debian 12 · Docker',
    parent: IDS.node1,
    octet: 21,
    usage: usage(34, 52, 40),
  }),
  system({
    id: IDS.ctArr,
    name: 'ct-arr',
    kind: 'lxc',
    icon: 'docker',
    os: 'LXC · Debian 12 · Docker',
    parent: IDS.node1,
    octet: 22,
    usage: usage(9, 38, 55),
  }),
  system({
    id: IDS.vmHome,
    name: 'vm-home',
    kind: 'vm',
    icon: 'homeassistant',
    os: 'VM · Home Assistant OS 14',
    parent: IDS.node1,
    octet: 23,
    usage: usage(4, 46, 28),
  }),
  system({
    id: IDS.ctTools,
    name: 'ct-tools',
    kind: 'lxc',
    icon: 'docker',
    os: 'LXC · Debian 12 · Docker',
    parent: IDS.node1,
    octet: 24,
    status: 'Idle',
    usage: usage(0, 0, 33),
    uptime: 'stopped 2 days',
  }),
  system({
    id: IDS.nas1,
    name: 'nas-1',
    kind: 'host',
    icon: 'unraid',
    os: 'Unraid 7.0',
    parent: IDS.switch,
    octet: 11,
    status: 'Warning',
    usage: usage(12, 44, 91),
    cpuModel: 'AMD Ryzen 5 5600G · 12 threads',
    memGb: 32,
    updates: [update('orca', 'orca', '0.41.2', '0.43.0')],
    disks: [
      { name: 'disk1', model: '16 TB HDD', sizeGb: 16000, usedPct: 93, status: 'Warning' },
      { name: 'disk2', model: '16 TB HDD', sizeGb: 16000, usedPct: 89, status: 'Healthy' },
      { name: 'parity', model: '16 TB HDD', sizeGb: 16000, usedPct: 0, status: 'Healthy' },
      { name: 'cache', model: '1 TB NVMe', sizeGb: 1000, usedPct: 47, status: 'Healthy' },
    ],
    shares: [
      { id: 'nas1-media', name: 'media', protocol: 'nfs', path: '/mnt/user/media', sizeGb: 24000, usedPct: 91, tags: ['media-1', 'tv-1', 'movies-1'] },
      { id: 'nas1-downloads', name: 'downloads', protocol: 'nfs', path: '/mnt/user/downloads', sizeGb: 2000, usedPct: 38, tags: ['downloads-1', 'tv-1'] },
      { id: 'nas1-photos', name: 'photos', protocol: 'smb', path: '\\\\nas-1.example.internal\\photos', sizeGb: 4000, usedPct: 52, tags: ['photos-1'] },
      { id: 'nas1-backups', name: 'backups', protocol: 'smb', path: '\\\\nas-1.example.internal\\backups', sizeGb: 6000, usedPct: 64, tags: ['node-1', 'backup-1'] },
      { id: 'nas1-archive', name: 'archive', protocol: 's3', path: 's3://archive.example.internal/media', sizeGb: 10000, usedPct: 12, tags: [] },
    ],
    plugins: [plugin('unraid', 'Unraid', '0.7.1', 'stable', 18, '0.8.0'), plugin('nfs', 'NFS', '1.0.4', 'stable'), plugin('smb', 'SMB', '1.0.2', 'beta')],
  }),
  system({
    id: IDS.node2,
    name: 'node-2',
    kind: 'host',
    icon: 'proxmox',
    os: 'Proxmox VE 8.3',
    parent: IDS.switch,
    octet: 12,
    status: 'Failed',
    usage: usage(0, 0, 0),
    uptime: 'down 3 hours',
    cpuModel: 'Intel N100 · 4 threads',
    memGb: 16,
  }),
  system({
    id: IDS.workstation1,
    name: 'workstation-1',
    kind: 'device',
    icon: 'penguin',
    os: 'Linux · Fedora 41',
    parent: IDS.switch,
    octet: 13,
    usage: usage(27, 63, 48),
    cpuModel: 'AMD Ryzen 9 7950X · 32 threads',
    memGb: 64,
    plugins: [plugin('ollama', 'Ollama', '0.4.0', 'nightly')],
  }),
  system({
    id: IDS.laptop1,
    name: 'laptop-1',
    kind: 'device',
    icon: 'orca',
    os: 'macOS 15',
    parent: IDS.gateway,
    octet: 14,
    usage: usage(11, 58, 70),
    uptime: 'up 3 days',
  }),
];

const streams: Stream[] = [
  { id: 's1', user: 'member-1', title: 'Big Buck Bunny', device: 'Living room TV', mode: 'direct', progress: 42 },
  { id: 's2', user: 'member-2', title: 'Sintel', device: 'Phone', mode: 'transcode', progress: 71 },
  { id: 's3', user: 'admin-1', title: 'Tears of Steel', device: 'Browser', mode: 'transcode', progress: 15 },
];

const libraries: Library[] = [
  { id: 'lib-movies', name: 'Movies', kind: 'Movies', items: 1284, lastScan: '2 hours ago', state: 'idle' },
  { id: 'lib-tv', name: 'TV shows', kind: 'Shows', items: 312, lastScan: '2 hours ago', state: 'idle' },
  { id: 'lib-music', name: 'Music', kind: 'Music', items: 8421, lastScan: 'Yesterday', state: 'idle' },
  { id: 'lib-home', name: 'Home videos', kind: 'Other', items: 97, lastScan: 'Dec 10', state: 'idle' },
];

export interface ServiceSeed {
  id: string;
  name: string;
  app: string;
  icon: string;
  host: string;
  version: string;
  usage: Usage;
  status?: Status;
  running?: boolean;
  streams?: Stream[];
  libraries?: Library[];
  mounts?: Service['mounts'];
  updates?: Update[];
  connections?: Connection[];
}

const LOG_TEXT: [LogLine['level'], string][] = [
  ['info', 'Started, listening on :8080'],
  ['info', 'Health check passed'],
  ['info', 'Scheduled task finished in 1.2s'],
  ['warn', 'Slow response from upstream (2.4s)'],
  ['info', 'Config reloaded'],
  ['error', 'Retrying connection to downloads-1'],
  ['info', 'Health check passed'],
];

const logsFor = (name: string): LogLine[] =>
  LOG_TEXT.map(([level, text], i) => ({
    id: i,
    at: `12:${String(10 + i * 3).padStart(2, '0')}:0${String(i)}`,
    level,
    text: `${name}: ${text}`,
  }));

const series = (base: number, seedNum: number) =>
  Array.from({ length: 24 }, (_, i) =>
    Math.max(0, Math.min(100, Math.round(base + 8 * Math.sin((i + seedNum) / 3)))),
  );

const serviceSettings = (name: string): Setting[] => [
  { key: 'name', label: 'Display name', value: name },
  { key: 'url', label: 'Web address', value: `https://${name}.example.internal` },
  { key: 'restart', label: 'Restart policy', value: 'Unless stopped' },
  { key: 'memory', label: 'Memory limit', value: '2 GB' },
];

export function service(seed: ServiceSeed): Service {
  return {
    id: seed.id,
    name: seed.name,
    app: seed.app,
    icon: seed.icon,
    host: seed.host,
    status: seed.status ?? 'Healthy',
    running: seed.running ?? true,
    version: seed.version,
    uptime: seed.running === false ? 'stopped' : 'up 6 days',
    url: `https://${seed.name}.example.internal`,
    usage: seed.usage,
    streams: seed.streams ?? [],
    libraries: seed.libraries ?? [],
    mounts: seed.mounts ?? [],
    routes: [
      route('Web', `https://${seed.name}.example.internal`, 'Reverse proxy'),
      route('LAN', `http://198.51.100.${String(Number(seed.id.slice(-3)) % 200)}:8080`, 'LAN'),
      route('Remote', `https://${seed.name}.remote.example.internal`, 'VPN', seed.app !== 'Plex'),
    ],
    backups: [
      backup(`${seed.name}-config`, 'Config', 'nas-1 · backups', 'Daily 03:00', 'Keep 14 daily', 'Today 03:00'),
      backup(`${seed.name}-offsite`, 'Offsite', 's3 · offsite.example.internal', 'Weekly Sun', 'Keep 8 weekly', 'Sun 05:00'),
    ],
    updates: seed.updates ?? [],
    connections: seed.connections ?? [
      { role: 'Name lookups', serviceId: IDS.dns1, ok: true, note: 'Resolves through dns-1' },
    ],
    logs: logsFor(seed.name),
    metrics: { cpu: series(seed.usage.cpu, seed.name.length), mem: series(seed.usage.mem, seed.name.length + 5) },
    settings: serviceSettings(seed.name),
  };
}

const services: Service[] = [
  service({
    id: IDS.media1,
    name: 'media-1',
    app: 'Plex',
    icon: 'plex',
    host: IDS.ctMedia,
    version: '1.41.3',
    usage: usage(34, 21, 40),
    streams,
    libraries,
    mounts: [
      { shareId: 'nas1-media', path: '/data/media', level: 'guest', readOnly: true },
    ],
    updates: [update('plex', 'Plex Media Server', '1.41.3', '1.41.4')],
    connections: [
      { role: 'TV source', serviceId: IDS.tv1, ok: true, note: 'Imports new episodes' },
      { role: 'Movie source', serviceId: IDS.movies1, ok: true, note: 'Imports new films' },
      { role: 'Name lookups', serviceId: IDS.dns1, ok: true, note: 'Resolves through dns-1' },
    ],
  }),
  service({
    id: IDS.music1,
    name: 'music-1',
    app: 'Navidrome',
    icon: 'navidrome',
    host: IDS.ctMedia,
    version: '0.53.3',
    usage: usage(2, 6, 40),
    libraries: [{ id: 'lib-music2', name: 'Music', kind: 'Music', items: 8421, lastScan: 'Yesterday', state: 'idle' }],
  }),
  service({
    id: IDS.photos1,
    name: 'photos-1',
    app: 'Immich',
    icon: 'immich',
    host: IDS.ctMedia,
    version: '1.122.0',
    usage: usage(7, 18, 40),
    mounts: [{ shareId: 'nas1-photos', path: '/photos', level: 'service', readOnly: false }],
  }),
  service({
    id: IDS.tv1,
    name: 'tv-1',
    app: 'Sonarr',
    icon: 'arr',
    host: IDS.ctArr,
    version: '4.0.10',
    usage: usage(3, 5, 55),
    mounts: [
      { shareId: 'nas1-media', path: '/tv', level: 'guest', readOnly: false },
      { shareId: 'nas1-downloads', path: '/downloads', level: 'guest', readOnly: false },
    ],
    updates: [update('sonarr', 'Sonarr', '4.0.10', '4.1.0')],
    connections: [
      { role: 'Download client', serviceId: IDS.downloads1, ok: false, note: 'Stopped, downloads are paused' },
      { role: 'Media player', serviceId: IDS.media1, ok: true, note: 'Scans TV after import' },
      { role: 'Name lookups', serviceId: IDS.dns1, ok: true, note: 'Resolves through dns-1' },
    ],
  }),
  service({
    id: IDS.movies1,
    name: 'movies-1',
    app: 'Radarr',
    icon: 'arr',
    host: IDS.ctArr,
    version: '5.14.0',
    usage: usage(2, 4, 55),
    mounts: [{ shareId: 'nas1-media', path: '/movies', level: 'guest', readOnly: false }],
  }),
  service({
    id: IDS.downloads1,
    name: 'downloads-1',
    app: 'qBittorrent',
    icon: 'qbittorrent',
    host: IDS.ctArr,
    version: '5.0.2',
    status: 'Idle',
    running: false,
    usage: usage(0, 0, 55),
    mounts: [{ shareId: 'nas1-downloads', path: '/downloads', level: 'guest', readOnly: false }],
  }),
  service({
    id: IDS.books1,
    name: 'books-1',
    app: 'Audiobookshelf',
    icon: 'audiobookshelf',
    host: IDS.ctArr,
    version: '2.17.5',
    usage: usage(1, 3, 55),
  }),
  service({
    id: IDS.home1,
    name: 'home-1',
    app: 'Home Assistant',
    icon: 'homeassistant',
    host: IDS.vmHome,
    version: '2024.12.3',
    usage: usage(4, 46, 28),
  }),
  service({
    id: IDS.git1,
    name: 'git-1',
    app: 'Gitea',
    icon: 'gitea',
    host: IDS.ctTools,
    version: '1.22.4',
    status: 'Idle',
    running: false,
    usage: usage(0, 0, 33),
  }),
  service({
    id: IDS.backup1,
    name: 'backup-1',
    app: 'Backup server',
    icon: 'pbs',
    host: IDS.nas1,
    version: '3.3.2',
    status: 'Failed',
    usage: usage(5, 12, 64),
  }),
  service({
    id: IDS.dns1,
    name: 'dns-1',
    app: 'AdGuard Home',
    icon: 'adguard',
    host: IDS.gateway,
    version: '0.107.55',
    usage: usage(1, 9, 22),
  }),
];

const titles = [
  'Big Buck Bunny', 'Sintel', 'Tears of Steel', 'Elephants Dream', 'Cosmos Laundromat', 'Spring',
  'Agent 327', 'Caminandes', 'Glass Half', 'Hero', 'Charge', 'Sprite Fright', 'Coffee Run', 'Wing It',
];

const media: MediaItem[] = titles.map((title, i) => ({
  id: `m${String(i + 1)}`,
  title,
  library: i % 3 === 0 ? 'TV shows' : i % 3 === 1 ? 'Movies' : 'Home videos',
  year: 2006 + i,
  progress: i < 4 ? [42, 71, 15, 88][i] ?? null : null,
  hue: (i * 47) % 360,
}));


const catalog: CatalogPlugin[] = [
  { id: 'jellyfin', name: 'Jellyfin', icon: 'jellyfin', summary: 'Free media server', source: 'orca plugins', unsigned: false, installedOn: [] },
  { id: 'navidrome', name: 'Navidrome', icon: 'navidrome', summary: 'Music streaming', source: 'orca plugins', unsigned: false, installedOn: [IDS.ctMedia] },
  { id: 'immich', name: 'Immich', icon: 'immich', summary: 'Photo and video backup', source: 'orca plugins', unsigned: false, installedOn: [IDS.ctMedia] },
  { id: 'syncthing', name: 'Syncthing', icon: 'syncthing', summary: 'File sync between devices', source: 'orca plugins', unsigned: false, installedOn: [] },
  { id: 'uptime-kuma', name: 'Uptime Kuma', icon: 'uptime-kuma', summary: 'Uptime monitoring', source: 'community', unsigned: true, installedOn: [] },
  { id: 'ntfy', name: 'ntfy', icon: 'ntfy', summary: 'Push notifications', source: 'orca plugins', unsigned: false, installedOn: [] },
  { id: 'mqtt', name: 'MQTT', icon: 'mqtt', summary: 'Message broker for devices', source: 'community', unsigned: true, installedOn: [] },
  { id: 'traefik', name: 'Traefik', icon: 'traefik', summary: 'Reverse proxy', source: 'orca plugins', unsigned: false, installedOn: [] },
];

const people: Person[] = [
  { id: ADMIN_ID, name: ADMIN_USER, email: 'admin-1@example.internal', role: 'super-admin', status: 'active', groups: [IDS.groupAdmins], lastSeen: 'Now' },
  { id: MEMBER_ID, name: MEMBER_USER, email: 'member-1@example.internal', role: 'member', status: 'active', groups: [IDS.groupFamily], lastSeen: '1 hour ago' },
  { id: MEMBER_2_ID, name: 'member-2', email: 'member-2@example.internal', role: 'member', status: 'active', groups: [IDS.groupFamily], lastSeen: 'Yesterday' },
  { id: MEMBER_3_ID, name: 'member-3', email: 'member-3@example.internal', role: 'member', status: 'pending', groups: [IDS.groupFriends], lastSeen: 'Never' },
  { id: uuid(305), name: 'guest-1', email: 'guest-1@example.internal', role: 'member', status: 'invited', groups: [IDS.groupFriends], lastSeen: 'Never' },
  { id: uuid(306), name: 'guest-2', email: 'guest-2@example.internal', role: 'member', status: 'disabled', groups: [], lastSeen: 'Oct 2' },
];

const groups: Group[] = [
  { id: IDS.groupAdmins, name: 'Admins', vpn: true, grants: [], activity: ['admin-1 created Admins · Sep 3'] },
  {
    id: IDS.groupFamily,
    name: 'Family',
    vpn: true,
    activity: ['admin-1 gave Family use of media-1 · Dec 2', 'admin-1 turned on VPN for Family · Nov 18'],
    grants: [
      { serviceId: IDS.media1, level: 'use', expires: null },
      { serviceId: IDS.photos1, level: 'use', expires: null },
      { serviceId: IDS.home1, level: 'manage', expires: null },
    ],
  },
  {
    id: IDS.groupFriends,
    name: 'Friends',
    vpn: false,
    activity: ['admin-1 gave Friends use of media-1 until Mar 1 · Dec 1'],
    grants: [{ serviceId: IDS.media1, level: 'use', expires: 'Mar 1' }],
  },
];

const jobs: Job[] = [
  {
    id: uuid(501),
    title: 'Move media-1 to node-2',
    status: 'running',
    when: 'Started 2 min ago',
    steps: [
      { title: 'Check the new host has room', state: 'done' },
      { title: 'Stop media-1', state: 'done' },
      { title: 'Copy settings and metadata', state: 'running' },
      { title: 'Start on the new host', state: 'waiting' },
      { title: 'Check it plays', state: 'waiting' },
    ],
  },
  { id: uuid(502), title: 'Nightly backups', status: 'done', when: 'Finished 03:12 · 41 min', steps: [{ title: 'Back up 9 services', state: 'done' }] },
  { id: uuid(503), title: 'Fix storage mount', status: 'failed', when: 'Failed 11:40 · rolled back', steps: [{ title: 'Remount nas-1 backups', state: 'failed' }] },
  { id: uuid(504), title: 'Update 2 plugins', status: 'done', when: 'Finished yesterday 22:05', steps: [{ title: 'Update Proxmox and Unraid plugins', state: 'done' }] },
  { id: uuid(505), title: 'Renew mesh certificate', status: 'cancelled', when: 'Cancelled Nov 24 · rolled back', steps: [{ title: 'Issue new certificate', state: 'waiting' }] },
];

const serviceTypes: ServiceType[] = [
  { id: 'sonarr', name: 'TV downloader', icon: 'arr', role: 'Sonarr', mounts: ['TV library', 'Downloads'], chain: ['nas-1 media → /mnt/media/tv → container /tv', 'nas-1 downloads → /mnt/downloads → container /downloads'], links: ['Download client: downloads-1', 'Media player scans: media-1'] },
  { id: 'jellyfin', name: 'Media player', icon: 'jellyfin', role: 'Jellyfin', mounts: ['Media library'], chain: ['nas-1 media → /mnt/media → container /media'], links: ['Sources: tv-1, movies-1'] },
  { id: 'navidrome', name: 'Music player', icon: 'navidrome', role: 'Navidrome', mounts: ['Music library'], chain: ['nas-1 media → /mnt/media/music → container /music'], links: [] },
  { id: 'syncthing', name: 'File sync', icon: 'syncthing', role: 'Syncthing', mounts: ['Sync folder'], chain: ['new share sync on nas-1 → /mnt/sync → container /sync'], links: [] },
];

const ago = (min: number) =>
  min < 60 ? `${String(min)} min ago` : min < 1440 ? `${String(Math.round(min / 60))} hours ago` : 'Yesterday';

const note = (
  id: string,
  user: string,
  title: string,
  body: string,
  severity: UserNotification['severity'],
  ageMin: number,
  target: Target | null,
  read = false,
  actionable = false,
): UserNotification => ({ id, user, title, body, severity, ageMin, at: ago(ageMin), target, read, actionable });

export function seed(): DesignData {
  return {
    systems: structuredClone(systems),
    services: structuredClone(services),
    media: structuredClone(media),
    mediaTypes: ['Audiobooks', 'Comics', 'Podcasts', 'Live TV'],
    myServices: {
      [ADMIN_ID]: [
        { serviceId: IDS.media1, access: 'granted', howTo: ['Open media-1.example.internal or the Plex app.', 'Sign in with your orca account.'] },
        { serviceId: IDS.home1, access: 'granted', howTo: ['Open home-1.example.internal or the Home Assistant app.'] },
      ],
      [MEMBER_ID]: [
        {
          serviceId: IDS.media1,
          access: 'granted',
          howTo: [
            'On a TV: install the Plex app and choose media-1.',
            'On a phone: install Plex and sign in with your orca account.',
            'In a browser: open media-1.example.internal.',
          ],
        },
        { serviceId: IDS.music1, access: 'none', howTo: ['Open music-1.example.internal or any Subsonic app.'] },
        { serviceId: IDS.photos1, access: 'pending', howTo: ['Install the Immich app and point it at photos-1.example.internal.'] },
        { serviceId: IDS.books1, access: 'none', howTo: ['Install Audiobookshelf and add books-1.example.internal.'] },
      ],
    },
    requests: [
      { id: 'r1', user: MEMBER_ID, kind: 'access', target: IDS.photos1, note: 'For the family album', at: '10 min ago', status: 'pending' },
      { id: 'r2', user: MEMBER_2_ID, kind: 'media-type', target: 'Audiobooks', note: 'Long drives', at: '2 hours ago', status: 'pending' },
      { id: 'r3', user: MEMBER_3_ID, kind: 'access', target: IDS.media1, note: '', at: 'Yesterday', status: 'pending' },
    ],
    notifications: [
      note('n1', MEMBER_ID, 'Your request is ready', 'Access to music-1 was approved. Open Requests for how to listen.', 'info', 45, { kind: 'page', path: '/requests' }),
      note('n2', MEMBER_ID, 'New in Movies', 'Spring was added to Movies.', 'info', 60, { kind: 'page', path: '/media' }),
      note('n3', MEMBER_ID, 'Downloading Sintel', '62% · about 8 minutes left.', 'info', 5, { kind: 'page', path: '/media' }),
      note('n4', MEMBER_ID, 'Maintenance Sunday', 'media-1 restarts Sunday 03:00 for updates.', 'info', 1440, null, true),
      note('n5', ADMIN_ID, 'Backup failed', 'Offsite copy on node-1 failed: destination unreachable.', 'error', 20, { kind: 'system', id: IDS.node1 }),
      note('n6', ADMIN_ID, 'Approval needed', '3 requests are waiting: access and a new media type.', 'warn', 10, { kind: 'page', path: '/requests' }, false, true),
      note('n7', ADMIN_ID, 'Updates available', 'node-1 has 3 updates, nas-1 has 1, media-1 has 1.', 'info', 90, { kind: 'page', path: '/dashboard' }),
      note('n8', ADMIN_ID, 'Service provisioned', 'books-1 (Audiobookshelf) is running on ct-arr.', 'info', 180, { kind: 'service', id: IDS.books1 }),
      note('n9', ADMIN_ID, 'Download progress', 'downloads-1 is stopped with 4 items queued.', 'warn', 30, { kind: 'service', id: IDS.downloads1 }),
    ],
    catalog: structuredClone(catalog),
    sources: [
      { id: uuid(601), name: 'orca plugins', url: 'https://plugins.example.internal', plugins: 42, trusted: true },
      { id: uuid(602), name: 'community', url: 'https://community.example.internal', plugins: 17, trusted: false },
    ],
    people: structuredClone(people),
    groups: structuredClone(groups),
    jobs: structuredClone(jobs),
    home: {
      room: 'Living room',
      scenes: ['Movie night', 'Relax', 'Good night', 'All off'],
      activeScene: null,
      lights: [
        { id: 'l1', name: 'Ceiling', level: 40, on: true },
        { id: 'l2', name: 'Floor lamp', level: 60, on: true },
        { id: 'l3', name: 'TV backlight', level: 30, on: true },
        { id: 'l4', name: 'Reading light', level: 0, on: false },
      ],
      playing: { device: 'Living room TV', title: 'Big Buck Bunny', position: '4:12 of 9:56', paused: false },
    },
    serviceTypes: structuredClone(serviceTypes),
    setupKey: 'JBSW Y3DP EHPK 3PXP',
    issues: [
      { id: 'i1', status: 'Failed', title: 'node-2 is down', sub: 'Unreachable for 3 hours', target: { kind: 'system', id: IDS.node2 } },
      { id: 'i2', status: 'Warning', title: 'nas-1 disk1 is 93% full', sub: 'Storage', target: { kind: 'system', id: IDS.nas1 } },
      { id: 'i3', status: 'Failed', title: 'backup-1 last run failed', sub: 'Backups', target: { kind: 'service', id: IDS.backup1 } },
    ],
  };
}
