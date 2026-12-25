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
  Tone,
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
  | { kind: 'stages'; id: string; title: string; stages: Stage[]; actions: AllowedAction[] }
  | {
      kind: 'breakdown';
      id: string;
      title: string;
      unit: ChartUnit;
      total: number;
      slices: ChartSlice[];
    }
  | {
      kind: 'series';
      id: string;
      title: string;
      unit: ChartUnit;
      max: number | null;
      series: Series[];
    };

export type ChartUnit = 'count' | 'percent' | 'bytes';

export interface ChartSlice {
  id: string;
  label: Text;
  value: number;
  tone: Tone;
  target: Target | null;
}

export interface SeriesPoint {
  at: number;
  value: number;
}

export interface Series {
  id: string;
  label: Text;
  points: SeriesPoint[];
}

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

export interface CredentialArgs {
  accountId: Uuid;
}

export interface RevealedCredential {
  accountId: Uuid;
  username: string;
  value: string;
}
