import type { MountHealth } from '$lib/client/types.gen';
import type {
  AllowedAction,
  Attention,
  Fact,
  FieldValue,
  FormField,
  Health,
  Ref,
  Remediation,
  Scope,
  Text,
  Tile,
  Uuid,
} from './plan';

export interface ScopeArgs {
  systemId: Uuid | null;
}

export type StoragePlatform = 'unraid' | 'proxmox' | 'linux';

export interface StorageSystemRow {
  system: Ref;
  platform: StoragePlatform;
  health: Health;
  usedBytes: number;
  totalBytes: number;
  summary: Text;
  headline: Text;
}

export interface StorageFlowLink {
  id: Uuid;
  nodes: Text[];
}

export interface StorageOverview {
  scope: Scope;
  health: Health;
  headline: Text;
  tiles: Tile[];
  attention: Attention[];
  systems: StorageSystemRow[];
  flows: StorageFlowLink[];
  flowNote: Text;
}

export type DiskMedia = 'hdd' | 'ssd' | 'nvme';

export type DiskUseKind = 'pool' | 'share' | 'mount' | 'guest';

export interface DiskUse {
  id: Uuid;
  kind: DiskUseKind;
  name: Text;
}

export interface DiskView {
  id: Uuid;
  system: Ref;
  platform: StoragePlatform;
  device: string;
  byIdPath: string;
  model: string;
  serial: string;
  sizeBytes: number;
  media: DiskMedia;
  health: Health;
  headline: Text;
  facts: Fact[];
  smart: Fact[];
  uses: DiskUse[];
  actions: AllowedAction[];
  remediation: Remediation | null;
}

export interface DiskList {
  scope: Scope;
  health: Health;
  headline: Text;
  attention: Attention[];
  disks: DiskView[];
}

export type MountProtocol = 'nfs4' | 'smb3';

export interface ProtocolView {
  kind: MountProtocol;
  label: string;
}

export type SourceState = 'active' | 'standby' | 'down' | 'disabled';

export interface MountSource {
  id: Uuid;
  rank: number;
  server: Ref;
  address: string;
  path: string;
  state: SourceState;
  latencyMs: number | null;
  replication: Text | null;
  actions: AllowedAction[];
}

export type ContextKind = 'host' | 'lxc' | 'docker' | 'vm';

export interface MountContext {
  id: Uuid;
  kind: ContextKind;
  consumer: Ref;
  effective: Text;
  live: boolean;
  detail: Text;
  actions: AllowedAction[];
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
  id: Uuid;
  at: number;
  kind: MountEventKind;
  title: Text;
  reason: Text;
}

export interface MountSummary {
  id: Uuid;
  share: Ref;
  host: Ref;
  target: string;
  protocol: ProtocolView;
  health: MountHealth;
  overall: Health;
  headline: Text;
  sources: MountSource[];
  contexts: MountContext[];
  lastEvent: MountEvent | null;
  remediation: Remediation | null;
}

export interface MountList {
  scope: Scope;
  health: Health;
  headline: Text;
  attention: Attention[];
  mounts: MountSummary[];
  actions: AllowedAction[];
}

export interface SourceSuggestion {
  id: Uuid;
  server: Ref;
  address: string;
  path: string;
  reason: Text;
  actions: AllowedAction[];
}

export interface MountDetail extends MountSummary {
  rankNote: Text;
  rank: AllowedAction;
  facts: Fact[];
  events: MountEvent[];
  suggestions: SourceSuggestion[];
  actions: AllowedAction[];
}

export interface MountIdArgs {
  mountId: Uuid;
}

export interface MountRankArgs {
  mountId: Uuid;
  order: Uuid[];
}

export interface MountSourceArgs {
  mountId: Uuid;
  sourceId: Uuid;
}

export interface SourceProbe {
  sourceId: Uuid;
  reachable: boolean;
  read: boolean;
  write: boolean;
  latencyMs: number | null;
  detail: Text;
}

export type ReplicationEngine = 'syncthing' | 'zfs_send' | 'rsync' | 'pbs_sync';

export type ReplicationState =
  'in_sync' | 'syncing' | 'behind' | 'stalled' | 'paused' | 'error' | 'conflicts';

export type EndpointRole = 'active' | 'standby' | 'replica';

export type ReplicationDirection = 'two_way' | 'one_way';

export type DeletePolicy = 'keep_on_target' | 'mirror';

export interface ReplicationEndpoint {
  id: Uuid;
  system: Ref;
  role: EndpointRole;
}

export interface FolderLocationView {
  system: Ref;
  path: string;
}

export interface ReplicationFolderView {
  id: Uuid;
  label: string;
  locations: FolderLocationView[];
}

export interface ConflictVersion {
  system: Ref;
  sizeBytes: number;
  modifiedAt: number;
  changed: boolean;
}

export interface ReplicationConflict {
  id: Uuid;
  path: string;
  versions: ConflictVersion[];
  actions: AllowedAction[];
}

export interface ReplicationPair {
  id: Uuid;
  name: string;
  engine: ReplicationEngine;
  engineLabel: string;
  direction: ReplicationDirection;
  sourceEndpoint: Uuid | null;
  endpoints: ReplicationEndpoint[];
  folders: ReplicationFolderView[];
  ignores: string[];
  state: ReplicationState;
  health: Health;
  headline: Text;
  facts: Fact[];
  remediation: Remediation | null;
  conflicts: ReplicationConflict[];
  actions: AllowedAction[];
}

export interface ReplicationList {
  scope: Scope;
  health: Health;
  headline: Text;
  attention: Attention[];
  pairs: ReplicationPair[];
  actions: AllowedAction[];
}

export interface PathRoot {
  id: Uuid;
  system: Ref;
  path: string;
  label: string;
}

export interface FolderLocationSpec {
  systemId: Uuid;
  rootId: Uuid;
  subpath: string;
}

export interface ReplicationFolderSpec {
  id: Uuid | null;
  label: string;
  locations: FolderLocationSpec[];
}

export interface ReplicationEndpointSpec {
  id: Uuid | null;
  systemId: Uuid;
}

export interface ReplicationSpec {
  id: Uuid | null;
  name: string;
  engine: ReplicationEngine;
  direction: ReplicationDirection;
  sourceSystemId: Uuid | null;
  endpoints: ReplicationEndpointSpec[];
  folders: ReplicationFolderSpec[];
  ignores: string[];
  deletes: DeletePolicy;
  settings: Record<string, FieldValue>;
  paused: boolean;
}

export interface EngineCapability {
  engine: ReplicationEngine;
  label: string;
  twoWay: boolean;
  multiEndpoint: boolean;
  ignores: boolean;
  settings: FormField[];
}

export interface DeletePolicyOption {
  value: DeletePolicy;
  label: Text;
}

export interface ReplicationEditor {
  title: Text;
  spec: ReplicationSpec;
  engines: EngineCapability[];
  systems: Ref[];
  roots: PathRoot[];
  deletePolicies: DeletePolicyOption[];
}

export interface ReplicationEditorArgs {
  pairId: Uuid | null;
}

export interface ReplicationPlanArgs {
  spec: ReplicationSpec;
}
