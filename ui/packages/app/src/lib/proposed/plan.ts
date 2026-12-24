import type { ExecutionPlan, PlannedChange } from '$lib/client/types.gen';

export type Uuid = string;

export type RefKind =
  | 'system'
  | 'guest'
  | 'service'
  | 'person'
  | 'share'
  | 'disk'
  | 'mount'
  | 'replication'
  | 'provider'
  | 'router';

export interface Ref {
  id: Uuid;
  kind: RefKind;
  name: string;
}

export type Segment = { text: string } | { ref: Ref } | { addr: string };

export type Text = Segment[];

export type Health = 'ok' | 'warn' | 'critical' | 'unknown';

export interface Fact {
  id: string;
  label: string;
  value: Text;
}

export type TargetKind =
  | 'storage'
  | 'disks'
  | 'mounts'
  | 'mount'
  | 'replication'
  | 'routes'
  | 'entity'
  | 'interfaces'
  | 'router'
  | 'dns'
  | 'migrate'
  | 'migration'
  | 'service'
  | 'logs';

export interface Target {
  kind: TargetKind;
  id: Uuid | null;
}

export interface Tile {
  id: string;
  label: string;
  value: Text;
  health: Health;
  target: Target | null;
}

export interface Scope {
  system: Ref | null;
  systems: Ref[];
}

export type FieldKind = 'text' | 'number' | 'select' | 'toggle' | 'list' | 'path' | 'secret_ref';

export type FieldValue = string | number | boolean | string[];

export interface FieldOption {
  value: string;
  label: Text;
}

export interface FormField {
  id: string;
  label: string;
  kind: FieldKind;
  value: FieldValue;
  required: boolean;
  options: FieldOption[];
  help: Text | null;
  masked: boolean;
}

export type ActionKind =
  | 'create'
  | 'edit'
  | 'delete'
  | 'repair'
  | 'retry'
  | 'rescan'
  | 'restart'
  | 'start'
  | 'stop'
  | 'update'
  | 'failover'
  | 'remount'
  | 'test'
  | 'replace'
  | 'resolve'
  | 'promote'
  | 'pause'
  | 'resume'
  | 'verify'
  | 'stage'
  | 'cutover'
  | 'rollback'
  | 'free_space'
  | 'open'
  | 'open_logs'
  | 'smart_test'
  | 'scrub'
  | 'spin_down'
  | 'identify'
  | 'add_to_pool'
  | 'format'
  | 'rank'
  | 'skip';

export type ActionIntent = 'primary' | 'secondary' | 'destructive';

export type EditorKind = 'replication' | 'routes' | 'rank' | 'service';

export type ActionOpens =
  | { kind: 'plan' }
  | { kind: 'form'; title: Text; fields: FormField[] }
  | { kind: 'editor'; editor: EditorKind; subject: Uuid | null }
  | { kind: 'link'; target: Target };

export interface AllowedAction {
  id: string;
  kind: ActionKind;
  label: Text;
  ariaLabel: Text;
  intent: ActionIntent;
  available: boolean;
  reason: Text | null;
  opens: ActionOpens;
}

export interface Remediation {
  id: string;
  health: Health;
  title: Text;
  cause: Text | null;
  actions: AllowedAction[];
}

export interface Attention extends Remediation {
  target: Target;
}

export type PlanRisk = 'low' | 'medium' | 'high' | 'destructive';

export type ChangeKind = 'add' | 'change' | 'remove' | 'keep';

export interface PlanChange extends PlannedChange {
  id: Uuid;
  action: ChangeKind;
  provider: string;
  group: string;
  subject: Text;
  summary: Text;
  before: Text | null;
  after: Text | null;
}

export interface Refusal {
  id: Uuid;
  subject: Text;
  reason: Text;
}

export type Confirmation = { kind: 'click' } | { kind: 'typed'; phrase: string; prompt: Text };

export interface Plan extends Omit<
  ExecutionPlan,
  'changes' | 'summary' | 'inputs' | 'howToExecute'
> {
  id: Uuid;
  title: Text;
  summary: Text;
  risk: PlanRisk;
  riskLabel: string;
  role: string;
  changes: PlanChange[];
  refusals: Refusal[];
  confirmation: Confirmation;
  rollback: Text | null;
  permanent: Text | null;
  expiresAt: number;
}

export interface PlanApplyArgs {
  planId: Uuid;
  confirmation: string | null;
}

export interface Created {
  ref: Ref;
  target: Target;
}

export interface PlanApplyOutput {
  planId: Uuid;
  result: Text;
  auditId: Uuid;
  appliedAt: number;
  created: Created | null;
}

export type ActionValues = Record<string, FieldValue>;

export interface ActionPlanArgs {
  actionId: string;
  values: ActionValues;
}

export type ApiErrorCode =
  | 'not_found'
  | 'invalid'
  | 'refused'
  | 'plan_expired'
  | 'plan_refused'
  | 'confirmation_mismatch'
  | 'forbidden'
  | 'unexpected'
  | 'empty';

export interface ApiErrorBody {
  code: ApiErrorCode;
  error: string;
  field?: string;
}

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogLine {
  id: Uuid;
  at: number;
  level: LogLevel;
  text: Text;
}

export interface LogView {
  subject: Ref;
  title: Text;
  lines: LogLine[];
}

export interface LogArgs {
  subjectId: Uuid;
}
