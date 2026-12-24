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
  | 'router'
  | 'workload'
  | 'cluster'
  | 'cloud'
  | 'device'
  | 'library'
  | 'plugin'
  | 'secret'
  | 'channel'
  | 'app';

export interface Ref {
  id: Uuid;
  kind: RefKind;
  name: string;
}

export type Segment = { text: string } | { ref: Ref } | { addr: string };

export type Text = Segment[];

export type Health = 'ok' | 'warn' | 'critical' | 'unknown';

export type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'accent';

export interface Status {
  label: string;
  tone: Tone;
}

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
  | 'logs'
  | 'topology'
  | 'workloads'
  | 'workload'
  | 'deploy'
  | 'backups'
  | 'users'
  | 'libraries'
  | 'downloads'
  | 'notifications'
  | 'secrets'
  | 'plugins'
  | 'plugin'
  | 'rollouts'
  | 'changes'
  | 'service_new'
  | 'systems'
  | 'actions'
  | 'releases';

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

export type FieldKind =
  | 'text'
  | 'number'
  | 'select'
  | 'choice'
  | 'toggle'
  | 'list'
  | 'rows'
  | 'path'
  | 'secret_ref'
  | 'secret';

export type FieldCell = string | number | boolean;

export type FieldRow = Record<string, FieldCell>;

export type FieldValue = FieldCell | string[] | FieldRow[];

export interface FieldOption {
  value: string;
  label: Text;
  summary: Text | null;
  available: boolean;
  reason: Text | null;
}

export interface FormField {
  id: string;
  label: string;
  kind: FieldKind;
  value: FieldValue;
  required: boolean;
  options: FieldOption[];
  columns: FormField[];
  help: Text | null;
  masked: boolean;
  refresh: boolean;
}

export type ActionIntent = 'primary' | 'secondary' | 'destructive';

export type EditorKind = 'replication' | 'routes' | 'rank';

export type DraftKind = 'service' | 'deploy';

export type ActionOpens =
  | { kind: 'plan' }
  | { kind: 'form'; title: Text; fields: FormField[] }
  | { kind: 'editor'; editor: EditorKind; subject: Uuid | null }
  | { kind: 'draft'; draft: DraftKind; subject: Uuid | null; step: string | null }
  | { kind: 'link'; target: Target };

export interface AllowedAction {
  id: string;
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

export interface PlanChange {
  id: Uuid;
  badge: Status;
  provider: string;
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

export interface DeclaredSource {
  path: string;
  commit: string;
  changedAt: number;
  drift: Status | null;
}

export interface PlanGroup {
  id: Uuid;
  title: string;
  changes: PlanChange[];
}

export interface Plan {
  id: Uuid;
  title: Text;
  summary: Text;
  risk: Status;
  confirmIntent: ActionIntent;
  role: string;
  groups: PlanGroup[];
  refusals: Refusal[];
  confirmation: Confirmation;
  rollback: Text | null;
  permanent: Text | null;
  config: Text | null;
  origin: Text | null;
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
  config: Text | null;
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

export interface FieldProblem {
  field: string;
  message: string;
}

export interface DraftStep {
  id: string;
  label: string;
  reachable: boolean;
  providers: Ref[];
  fields: FormField[];
}

export interface DraftMove {
  step: string;
  label: string;
}

export interface Draft {
  id: Uuid;
  title: Text;
  step: string;
  steps: DraftStep[];
  values: ActionValues;
  problems: FieldProblem[];
  next: DraftMove | null;
  back: DraftMove | null;
  preview: string | null;
}

export interface DraftOpenArgs {
  draft: DraftKind;
  subjectId: Uuid | null;
  step: string | null;
}

export interface DraftValuesArgs {
  draftId: Uuid;
  values: ActionValues;
  step: string;
}
