import type {
  ActionIntent,
  ActionOpens,
  ActionPlanData,
  ActionPlanResponse,
  AllowedAction,
  Attention,
  DestinationKind,
  Fact,
  HealthLevel,
  LinkTarget,
  LogLevel,
  LogViewData,
  LogViewResponse,
  PlanApplyData,
  PlanApplyResponse,
  PlanChange,
  PlanConfirmation,
  PlanGroup,
  Ref,
  RefKind,
  RefusalView,
  RemediationView,
  Segment,
  Status,
  Tile,
  Tone,
} from '$lib/client/types.gen';

export type {
  ActionIntent,
  ActionOpens,
  AllowedAction,
  Attention,
  DestinationKind,
  Fact,
  HealthLevel,
  LogLevel,
  PlanChange,
  PlanConfirmation,
  PlanGroup,
  Ref,
  RefKind,
  RemediationView,
  Segment,
  Status,
  Tile,
  Tone,
};

export type Uuid = string;
export type Text = Segment[];
export type Target = LinkTarget;
export type Refusal = RefusalView;
export type Plan = ActionPlanResponse;
export type ActionPlanArgs = ActionPlanData['body'];
export type PlanApplyArgs = PlanApplyData['body'];
export type PlanApplyOutput = PlanApplyResponse;
export type LogView = LogViewResponse;
export type LogEntry = LogView['lines'][number];
export type LogArgs = LogViewData['body'];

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
