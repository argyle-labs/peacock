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

export type HealthLevel = 'ok' | 'warn' | 'critical' | 'unknown';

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

export type DestinationKind =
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
  | 'releases'
  | 'home'
  | 'apps';

export interface Target {
  kind: DestinationKind;
  id: Uuid | null;
}

export interface Tile {
  id: string;
  label: string;
  value: Text;
  health: HealthLevel;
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
  behaviors: FieldBehavior[];
}

export type FieldBehavior = 'masked' | 'refresh';

export type ActionIntent = 'primary' | 'secondary' | 'destructive';

export type EditorKind = 'replication' | 'routes' | 'rank';

export type DraftKind = 'service' | 'deploy';

export type ActionOpens =
  | { kind: 'plan' }
  | { kind: 'form'; title: Text; fields: FormField[] }
  | { kind: 'editor'; editor: EditorKind; subject: Uuid | null }
  | { kind: 'draft'; draft: DraftKind; subject: Uuid | null; step: string | null }
  | { kind: 'link'; target: Target }
  | { kind: 'reveal'; account: Uuid };

export interface AllowedAction {
  id: string;
  label: Text;
  ariaLabel: Text;
  intent: ActionIntent;
  available: boolean;
  reason: Text | null;
  opens: ActionOpens;
}

export interface RemediationView {
  id: string;
  health: HealthLevel;
  title: Text;
  cause: Text | null;
  actions: AllowedAction[];
}

export interface Attention extends RemediationView {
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

export type PlanConfirmation = { kind: 'click' } | { kind: 'typed'; phrase: string; prompt: Text };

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
  confirmation: PlanConfirmation;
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
  actionId: Uuid;
  values: ActionValues;
}

export type ErrorKind =
  | 'not_found'
  | 'invalid'
  | 'unauthorized'
  | 'forbidden'
  | 'conflict'
  | 'timeout'
  | 'unavailable'
  | 'internal';

export interface ApiErrorBody {
  kind: ErrorKind;
  message: string;
  code?: string;
  field?: string;
}

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  id: Uuid;
  at: number;
  level: LogLevel;
  text: Text;
}

export interface LogView {
  subject: Ref;
  title: Text;
  lines: LogEntry[];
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
