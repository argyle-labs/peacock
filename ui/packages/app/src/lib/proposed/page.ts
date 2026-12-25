import type {
  AllowedAction,
  DeclaredSource,
  Attention,
  Fact,
  HealthLevel,
  Ref,
  RemediationView,
  Status,
  Target,
  Text,
  Tile,
  Uuid,
} from './plan';

export interface Progress {
  percent: number;
  label: Text;
}

export interface Row {
  id: Uuid;
  name: Text;
  summary: Text;
  status: Status | null;
  badges: Status[];
  progress: Progress | null;
  link: Target | null;
  source: DeclaredSource | null;
  remediation: RemediationView | null;
  actions: AllowedAction[];
}

export interface CapabilityLine {
  id: string;
  label: string;
  status: Status;
  detail: Text;
}

export interface Stage {
  id: Uuid;
  title: Text;
  status: Status;
  detail: Text;
}

export type Block =
  | {
      kind: 'rows';
      id: string;
      title: string;
      rows: Row[];
      empty: Text;
      actions: AllowedAction[];
    }
  | { kind: 'facts'; id: string; title: string; facts: Fact[]; actions: AllowedAction[] }
  | { kind: 'capabilities'; id: string; title: string; capabilities: CapabilityLine[] }
  | { kind: 'stages'; id: string; title: string; stages: Stage[]; actions: AllowedAction[] };

export interface SeamPage {
  title: Text;
  subtitle: Text | null;
  health: HealthLevel;
  headline: Text;
  tiles: Tile[];
  attention: Attention[];
  blocks: Block[];
  actions: AllowedAction[];
}

export interface ScopeOption {
  id: Uuid | null;
  label: Text;
  current: boolean;
}

export interface TopologyNode {
  id: Uuid;
  ref: Ref;
  kindLabel: string;
  status: Status;
  summary: Text;
  children: TopologyNode[];
}

export interface TopologyView {
  health: HealthLevel;
  headline: Text;
  attention: Attention[];
  filters: ScopeOption[];
  roots: TopologyNode[];
}

export interface FilterArgs {
  filterId: Uuid | null;
}

export interface NodeArgs {
  nodeId: Uuid;
}

export interface WorkloadIdArgs {
  workloadId: Uuid;
}

export interface PluginIdArgs {
  pluginId: Uuid;
}
