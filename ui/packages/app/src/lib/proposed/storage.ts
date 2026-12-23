import type { MountHealth, RemountAggression } from '$lib/client/types.gen';
import type { Health, Ref, Scope, Target, Tile } from './plan';

export interface ScopeArgs {
  system: string | null;
}

export interface Attention {
  id: string;
  health: Health;
  title: string;
  detail: string;
  target: Target;
  action: string | null;
}

export type StoragePlatform = 'unraid' | 'proxmox' | 'linux';

export interface StorageSystemRow {
  system: Ref;
  platform: StoragePlatform;
  health: Health;
  usedBytes: number;
  totalBytes: number;
  disks: number;
  mounts: number;
  replication: string | null;
  headline: string;
}

export interface StorageFlowLink {
  disk: string;
  share: string;
  mount: string;
  consumers: string[];
}

export interface StorageOverview {
  scope: Scope;
  health: Health;
  headline: string;
  tiles: Tile[];
  attention: Attention[];
  systems: StorageSystemRow[];
  flows: StorageFlowLink[];
}

export type DiskMedia = 'hdd' | 'ssd' | 'nvme';

export type DiskActionKind =
  'smart_test' | 'scrub' | 'spin_down' | 'identify' | 'add_to_pool' | 'replace' | 'format';

export interface DiskAction {
  action: DiskActionKind;
  label: string;
  destructive: boolean;
  allowed: boolean;
  reason: string | null;
}

export interface DiskSmart {
  health: Health;
  temperatureC: number | null;
  reallocated: number;
  pending: number;
  powerOnHours: number;
  lastTest: string | null;
  trend: string;
}

export interface DiskUse {
  kind: 'pool' | 'share' | 'mount' | 'guest';
  name: string;
}

export interface DiskView {
  id: string;
  system: Ref;
  platform: StoragePlatform;
  device: string;
  model: string;
  serial: string;
  sizeBytes: number;
  media: DiskMedia;
  role: string;
  filesystem: string | null;
  usedBytes: number | null;
  health: Health;
  headline: string;
  smart: DiskSmart;
  uses: DiskUse[];
  actions: DiskAction[];
}

export interface DiskList {
  scope: Scope;
  health: Health;
  headline: string;
  disks: DiskView[];
}

export interface DiskPlanArgs {
  diskId: string;
  action: DiskActionKind;
}

export type MountProtocol = 'nfs4' | 'smb3';

export type SourceState = 'active' | 'standby' | 'down' | 'disabled';

export interface MountSource {
  id: string;
  rank: number;
  server: Ref;
  address: string;
  path: string;
  state: SourceState;
  latencyMs: number | null;
  replication: string | null;
}

export type ContextKind = 'host' | 'lxc' | 'docker' | 'vm';

export interface MountContext {
  kind: ContextKind;
  name: string;
  effective: string;
  live: boolean;
  detail: string;
}

export type MountEventKind =
  | 'failover'
  | 'failback'
  | 'failback_pending'
  | 'remount'
  | 'write_denied'
  | 'repaired'
  | 'reordered';

export interface MountEvent {
  id: string;
  atMs: number;
  kind: MountEventKind;
  title: string;
  reason: string;
}

export interface MountPolicyView {
  failover: boolean;
  returnToPrimary: boolean;
  aggression: RemountAggression;
}

export interface MountSummary {
  id: string;
  name: string;
  share: Ref;
  host: Ref;
  target: string;
  protocol: MountProtocol;
  health: MountHealth;
  overall: Health;
  headline: string;
  sources: MountSource[];
  contexts: MountContext[];
  policy: MountPolicyView;
  lastEvent: MountEvent | null;
}

export interface MountList {
  scope: Scope;
  health: Health;
  headline: string;
  mounts: MountSummary[];
}

export interface SourceSuggestion {
  server: Ref;
  address: string;
  path: string;
  reason: string;
}

export interface ContextOption {
  kind: ContextKind;
  name: string;
  path: string;
}

export interface MountDetail extends MountSummary {
  options: string;
  credentialRef: string | null;
  placements: number;
  events: MountEvent[];
  suggestions: SourceSuggestion[];
  contextOptions: ContextOption[];
}

export interface MountIdArgs {
  mountId: string;
}

export interface MountRankArgs {
  mountId: string;
  order: string[];
}

export interface MountSourceArgs {
  mountId: string;
  sourceId: string;
}

export interface MountContextArgs {
  mountId: string;
  kind: ContextKind;
  name: string;
  path: string;
}

export interface SourceProbe {
  sourceId: string;
  reachable: boolean;
  read: boolean;
  write: boolean;
  latencyMs: number | null;
  detail: string;
}

export type ReplicationEngine = 'syncthing' | 'zfs_send' | 'rsync' | 'pbs_sync';

export type ReplicationState = 'in_sync' | 'behind' | 'paused' | 'error' | 'conflicts';

export interface ReplicationEndpoint {
  system: Ref;
  share: string;
  role: 'active' | 'standby';
}

export interface VerifyResult {
  atMs: number;
  match: boolean;
  files: number;
  mismatches: number;
  detail: string;
}

export interface ReplicationPair {
  id: string;
  name: string;
  engine: ReplicationEngine;
  mode: 'two_way' | 'one_way';
  a: ReplicationEndpoint;
  b: ReplicationEndpoint;
  state: ReplicationState;
  headline: string;
  behindFiles: number;
  behindBytes: number;
  lastSyncMs: number | null;
  throughputBps: number | null;
  conflicts: number;
  deletesOnTarget: boolean;
  lastVerify: VerifyResult | null;
  mountsServed: number;
}

export interface ReplicationConflict {
  id: string;
  path: string;
  aSize: number;
  bSize: number;
  aModifiedMs: number;
  bModifiedMs: number;
}

export interface ReplicationRun {
  atMs: number;
  result: string;
  files: number;
  bytes: number;
}

export interface ReplicationList {
  scope: Scope;
  health: Health;
  headline: string;
  pairs: ReplicationDetail[];
}

export interface ReplicationDetail extends ReplicationPair {
  conflictList: ReplicationConflict[];
  runs: ReplicationRun[];
}

export interface ReplicationIdArgs {
  id: string;
}

export interface ConflictResolveArgs {
  id: string;
  conflictId: string;
  keep: 'a' | 'b' | 'both';
}
