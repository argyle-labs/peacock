export interface Ref {
  id: string;
  name: string;
}

export type Health = 'ok' | 'warn' | 'critical' | 'unknown';

export type PlanRisk = 'low' | 'medium' | 'high' | 'destructive';

export type ChangeKind = 'add' | 'change' | 'remove' | 'keep';

export interface PlanStep {
  target: string;
  provider: string;
  change: ChangeKind;
  summary: string;
  before: string | null;
  after: string | null;
}

export type Confirmation = { kind: 'click' } | { kind: 'typed'; phrase: string };

export interface Refusal {
  item: string;
  reason: string;
  mapping: string | null;
}

export interface Plan {
  id: string;
  title: string;
  risk: PlanRisk;
  role: string;
  steps: PlanStep[];
  refusals: Refusal[];
  confirmation: Confirmation;
  rollback: string | null;
  expiresAtMs: number;
}

export interface PlanApplyArgs {
  planId: string;
  confirmation: string | null;
}

export interface PlanApplyOutput {
  planId: string;
  result: string;
  auditId: string;
  appliedAtMs: number;
}

export interface ApiErrorBody {
  code: string;
  error: string;
  field?: string;
}

export type TargetKind =
  | 'disks'
  | 'mounts'
  | 'mount'
  | 'replication'
  | 'routes'
  | 'entity'
  | 'interfaces'
  | 'router'
  | 'dns';

export interface Target {
  kind: TargetKind;
  id: string | null;
}

export interface Tile {
  label: string;
  value: string;
  health: Health;
  target: Target | null;
}

export interface Scope {
  system: Ref | null;
  systems: Ref[];
}
