import type { ChartSlice, Progress, ScopeOption, Series } from './page';
import type {
  AllowedAction,
  Attention,
  Fact,
  FieldValue,
  FormField,
  HealthLevel,
  Ref,
  RemediationView,
  Status,
  Text,
  Tile,
  Uuid,
} from './plan';

export interface ScopeArgs {
  scopeId: Uuid | null;
}

export interface StorageSystemRow {
  system: Ref;
  health: HealthLevel;
  usage: Progress;
  summary: Text;
  headline: Text;
}

export interface StorageFlowLink {
  id: Uuid;
  nodes: Text[];
}

export interface StorageOverview {
  title: Text;
  scopes: ScopeOption[];
  health: HealthLevel;
  headline: Text;
  tiles: Tile[];
  attention: Attention[];
  systems: StorageSystemRow[];
  usage: ChartSlice[];
  history: Series[];
  flows: StorageFlowLink[];
  flowNote: Text;
}

export type DiskUseKind = 'pool' | 'share' | 'mount' | 'guest';

export interface DiskUse {
  id: Uuid;
  kind: DiskUseKind;
  name: Text;
}

export interface DiskView {
  id: Uuid;
  system: Ref;
  device: string;
  model: string;
  size: string;
  mediaLabel: string;
  health: HealthLevel;
  headline: Text;
  facts: Fact[];
  smart: Fact[];
  uses: DiskUse[];
  actions: AllowedAction[];
  remediation: RemediationView | null;
}

export interface DiskGroup {
  system: Ref;
  disks: DiskView[];
}

export interface DiskList {
  title: Text;
  scopes: ScopeOption[];
  health: HealthLevel;
  headline: Text;
  attention: Attention[];
  groups: DiskGroup[];
}

export type MountProtocol = 'nfs4' | 'smb3';

export interface ProtocolView {
  kind: MountProtocol;
  label: string;
}

export interface MountSource {
  id: Uuid;
  rank: number;
  server: Ref;
  address: string;
  path: string;
  status: Status;
  latencyMs: number | null;
  replication: Text | null;
  actions: AllowedAction[];
}

export interface MountContext {
  id: Uuid;
  kindLabel: string;
  consumer: Ref;
  effective: Text;
  live: boolean;
  detail: Text;
  actions: AllowedAction[];
}

export interface MountEvent {
  id: Uuid;
  at: number;
  status: Status;
  title: Text;
  reason: Text;
}

export interface MountSummary {
  id: Uuid;
  share: Ref;
  host: Ref;
  target: string;
  protocol: ProtocolView;
  status: Status;
  overall: HealthLevel;
  headline: Text;
  sources: MountSource[];
  contexts: MountContext[];
  lastEvent: MountEvent | null;
  remediation: RemediationView | null;
}

export interface MountList {
  title: Text;
  scopes: ScopeOption[];
  health: HealthLevel;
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
  status: Status;
  latencyMs: number | null;
  detail: Text;
}

export type ReplicationEngine = 'syncthing' | 'zfs_send' | 'rsync' | 'pbs_sync';

export type EndpointRole = 'active' | 'standby' | 'replica';

export type ReplicationDirection = 'two_way' | 'one_way';

export type DeletePolicy = 'keep_on_target' | 'mirror';

export interface ReplicationEndpoint {
  id: Uuid;
  system: Ref;
  roleLabel: string;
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
  summary: Text;
  modifiedAt: number;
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
  title: Text;
  kindLabel: string;
  endpoints: ReplicationEndpoint[];
  folders: ReplicationFolderView[];
  ignores: string[];
  status: Status;
  health: HealthLevel;
  headline: Text;
  facts: Fact[];
  remediation: RemediationView | null;
  conflicts: ReplicationConflict[];
  actions: AllowedAction[];
}

export interface ReplicationList {
  title: Text;
  scopes: ScopeOption[];
  health: HealthLevel;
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
  features: EngineFeature[];
  settings: FormField[];
}

export type EngineFeature = 'two_way' | 'multi_endpoint' | 'ignores';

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
