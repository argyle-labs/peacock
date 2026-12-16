import type { Target } from './links';

export type Status = 'Healthy' | 'Warning' | 'Failed' | 'Info' | 'Idle' | 'Planned' | 'Unknown';

export type NodeKind = 'gateway' | 'switch' | 'cluster' | 'host' | 'vm' | 'lxc' | 'device';

export interface Usage {
  cpu: number;
  mem: number;
  disk: number;
}

export interface Update {
  id: string;
  name: string;
  from: string;
  to: string;
  state: 'available' | 'updating' | 'done';
}

export interface Disk {
  name: string;
  model: string;
  sizeGb: number;
  usedPct: number;
  status: Status;
}

export type ShareProtocol = 'nfs' | 'smb' | 's3';

export interface Share {
  id: string;
  name: string;
  protocol: ShareProtocol;
  path: string;
  sizeGb: number;
  usedPct: number;
  tags: string[];
}

export type Channel = 'stable' | 'beta' | 'nightly';

export interface PluginInstall {
  id: string;
  name: string;
  icon: string;
  version: string;
  channel: Channel;
  loaded: boolean;
  tools: number;
  update: string | null;
  reason: string;
}

export interface Setting {
  key: string;
  label: string;
  value: string;
}

export interface BackupTarget {
  id: string;
  name: string;
  destination: string;
  schedule: string;
  retention: string;
  lastRun: string;
  status: Status;
  state: 'idle' | 'running';
}

export interface Route {
  name: string;
  url: string;
  via: string;
  reachable: boolean;
}

export interface HistoryEvent {
  at: string;
  text: string;
  status: Status;
}

export interface System {
  id: string;
  name: string;
  kind: NodeKind;
  icon: string;
  os: string;
  status: Status;
  uptime: string;
  address: string;
  fqdn: string;
  parent: string | null;
  usage: Usage | null;
  cpuModel: string;
  memGb: number;
  updates: Update[];
  disks: Disk[];
  shares: Share[];
  plugins: PluginInstall[];
  settings: Setting[];
  backups: BackupTarget[];
  routes: Route[];
  history: HistoryEvent[];
}

export interface Stream {
  id: string;
  user: string;
  title: string;
  device: string;
  mode: 'transcode' | 'direct';
  progress: number;
}

export interface Library {
  id: string;
  name: string;
  kind: string;
  items: number;
  lastScan: string;
  state: 'idle' | 'scanning';
}

export type MountLevel = 'service' | 'guest' | 'host';

export interface Mount {
  shareId: string;
  path: string;
  level: MountLevel;
  readOnly: boolean;
}

export interface Service {
  id: string;
  name: string;
  app: string;
  icon: string;
  host: string;
  status: Status;
  running: boolean;
  version: string;
  uptime: string;
  url: string;
  usage: Usage;
  streams: Stream[];
  libraries: Library[];
  mounts: Mount[];
  routes: Route[];
  backups: BackupTarget[];
  updates: Update[];
  connections: Connection[];
  logs: LogLine[];
  metrics: { cpu: number[]; mem: number[] };
  settings: Setting[];
}

export interface Connection {
  role: string;
  serviceId: string;
  ok: boolean;
  note: string;
}

export interface LogLine {
  id: number;
  at: string;
  level: 'info' | 'warn' | 'error';
  text: string;
}

export interface MediaItem {
  id: string;
  title: string;
  library: string;
  year: number;
  progress: number | null;
  hue: number;
}

export type Access = 'granted' | 'pending' | 'none';

export interface UserService {
  serviceId: string;
  access: Access;
  howTo: string[];
}

export interface AccessRequest {
  id: string;
  user: string;
  kind: 'access' | 'media-type';
  target: string;
  note: string;
  at: string;
  status: 'pending' | 'approved' | 'denied';
}

export interface UserNotification {
  id: string;
  user: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  target: Target | null;
  severity: 'info' | 'warn' | 'error';
  ageMin: number;
  actionable: boolean;
}

export interface Issue {
  id: string;
  status: Status;
  title: string;
  sub: string;
  target: Target;
}

export interface CatalogPlugin {
  id: string;
  name: string;
  icon: string;
  summary: string;
  source: string;
  unsigned: boolean;
  installedOn: string[];
}

export interface PluginSource {
  id: string;
  name: string;
  url: string;
  plugins: number;
  trusted: boolean;
}

export type PersonStatus = 'active' | 'invited' | 'pending' | 'disabled';

export interface Person {
  id: string;
  name: string;
  email: string;
  role: 'super-admin' | 'admin' | 'member';
  status: PersonStatus;
  groups: string[];
  lastSeen: string;
}

export interface Grant {
  serviceId: string;
  level: 'none' | 'use' | 'manage';
  expires: string | null;
}

export interface Group {
  id: string;
  name: string;
  grants: Grant[];
  vpn: boolean;
  activity: string[];
}

export interface JobStep {
  title: string;
  state: 'done' | 'running' | 'waiting' | 'failed';
}

export interface Job {
  id: string;
  title: string;
  status: 'running' | 'done' | 'failed' | 'cancelled';
  when: string;
  steps: JobStep[];
}

export interface Light {
  id: string;
  name: string;
  level: number;
  on: boolean;
}

export interface HomeControl {
  room: string;
  scenes: string[];
  activeScene: string | null;
  lights: Light[];
  playing: { device: string; title: string; position: string; paused: boolean };
}

export interface ServiceType {
  id: string;
  name: string;
  icon: string;
  role: string;
  mounts: string[];
  chain: string[];
  links: string[];
}

export interface LauncherApp {
  id: string;
  name: string;
  icon: string;
  purpose: string;
  url: string;
}

export interface DesignData {
  apps: LauncherApp[];
  systems: System[];
  services: Service[];
  media: MediaItem[];
  myServices: Record<string, UserService[]>;
  requests: AccessRequest[];
  notifications: UserNotification[];
  issues: Issue[];
  mediaTypes: string[];
  catalog: CatalogPlugin[];
  sources: PluginSource[];
  people: Person[];
  groups: Group[];
  jobs: Job[];
  home: HomeControl;
  serviceTypes: ServiceType[];
  setupKey: string;
}

export interface DesignActions {
  applyUpdate(ownerId: string, updateId: string): void;
  saveSetting(systemId: string, key: string, value: string): void;
  setChannel(systemId: string, pluginId: string, channel: Channel): void;
  saveBackup(ownerId: string, backupId: string, schedule: string, retention: string): void;
  runBackup(ownerId: string, backupId: string): void;
  scan(serviceId: string, libraryId: string | null): void;
  mount(serviceId: string, mount: Mount): void;
  unmount(serviceId: string, shareId: string): void;
  setRunning(serviceId: string, running: boolean): void;
  requestAccess(user: string, serviceId: string, note: string): void;
  requestMediaType(user: string, mediaType: string, note: string): void;
  decide(requestId: string, approve: boolean): void;
  markRead(notificationId: string): void;
  approvePluginUpdate(systemId: string, pluginId: string): void;
  installPlugin(catalogId: string, systemId: string): void;
  setSourceTrusted(sourceId: string, trusted: boolean): void;
  invite(name: string, email: string, groupId: string, vpn: boolean): void;
  setPersonStatus(personId: string, status: PersonStatus): void;
  setGrant(groupId: string, serviceId: string, level: Grant['level']): void;
  cancelJob(jobId: string): void;
  restore(ownerId: string, backupId: string, targetId: string): string;
  setLight(lightId: string, on: boolean, level: number): void;
  runScene(scene: string): void;
  togglePlayback(): void;
  createService(typeId: string, name: string, hostId: string): string;
  saveServiceSetting(serviceId: string, key: string, value: string): void;
}
