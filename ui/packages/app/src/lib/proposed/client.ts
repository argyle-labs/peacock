import { client } from '$lib/client/client.gen';
import type {
  DnsView,
  EntityArgs,
  EntityRoutes,
  InterfaceList,
  MigrationIdArgs,
  MigrationOptions,
  MigrationPlanArgs,
  MigrationView,
  ResolveArgs,
  Resolution,
  RouteIndex,
  RoutePlanArgs,
  RouterArgs,
  RouterView,
  SystemArgs,
} from './network';
import type {
  ActionPlanArgs,
  ApiErrorBody,
  ApiErrorCode,
  LogArgs,
  LogView,
  Plan,
  PlanApplyArgs,
  PlanApplyOutput,
} from './plan';
import type {
  ServiceDraft,
  ServiceDraftArgs,
  ServiceIdArgs,
  ServiceList,
  ServicePlanArgs,
  ServiceView,
} from './service';
import type {
  DiskList,
  MountDetail,
  MountIdArgs,
  MountList,
  MountRankArgs,
  MountSourceArgs,
  ReplicationEditor,
  ReplicationEditorArgs,
  ReplicationList,
  ReplicationPlanArgs,
  ScopeArgs,
  SourceProbe,
  StorageOverview,
} from './storage';

export type EmptyArgs = Record<string, never>;

export interface Verbs {
  'plan.apply': [PlanApplyArgs, PlanApplyOutput];
  'action.plan': [ActionPlanArgs, Plan];
  'log.view': [LogArgs, LogView];
  'storage.overview': [ScopeArgs, StorageOverview];
  'storage.disk.list': [ScopeArgs, DiskList];
  'storage.mount.summary': [ScopeArgs, MountList];
  'storage.mount.view': [MountIdArgs, MountDetail];
  'storage.mount.rank': [MountRankArgs, Plan];
  'storage.mount.probe': [MountSourceArgs, SourceProbe];
  'storage.replication.summary': [ScopeArgs, ReplicationList];
  'storage.replication.editor': [ReplicationEditorArgs, ReplicationEditor];
  'storage.replication.plan': [ReplicationPlanArgs, Plan];
  'route.index': [EmptyArgs, RouteIndex];
  'route.view': [EntityArgs, EntityRoutes];
  'route.plan': [RoutePlanArgs, Plan];
  'network.interface.list': [SystemArgs, InterfaceList];
  'network.router.view': [RouterArgs, RouterView];
  'dns.view': [EmptyArgs, DnsView];
  'dns.resolve': [ResolveArgs, Resolution];
  'network.migration.options': [EmptyArgs, MigrationOptions];
  'network.migration.plan': [MigrationPlanArgs, MigrationView];
  'network.migration.view': [MigrationIdArgs, MigrationView];
  'service.list': [EmptyArgs, ServiceList];
  'service.view': [ServiceIdArgs, ServiceView];
  'service.draft': [ServiceDraftArgs, ServiceDraft];
  'service.plan': [ServicePlanArgs, Plan];
}

export type Verb = keyof Verbs;

export class ApiError extends Error {
  code: ApiErrorBody['code'];
  field: string | null;

  constructor(body: ApiErrorBody) {
    super(body.error);
    this.code = body.code;
    this.field = body.field ?? null;
  }
}

const CODES: ReadonlySet<string> = new Set<ApiErrorCode>([
  'not_found',
  'invalid',
  'refused',
  'plan_expired',
  'plan_refused',
  'confirmation_mismatch',
  'forbidden',
  'unexpected',
  'empty',
]);

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    CODES.has(value.code) &&
    'error' in value &&
    typeof value.error === 'string' &&
    (!('field' in value) || typeof value.field === 'string')
  );
}

export async function call<V extends Verb>(verb: V, args: Verbs[V][0]): Promise<Verbs[V][1]> {
  const res = await client.post<{ 200: Verbs[V][1] }, { default: unknown }>({
    url: `/api/v1/${verb}`,
    body: args,
    throwOnError: false,
  });
  if (res.error !== undefined) {
    throw new ApiError(
      isErrorBody(res.error) ? res.error : { code: 'unexpected', error: `${verb} failed` },
    );
  }
  if (res.data === undefined)
    throw new ApiError({ code: 'empty', error: `${verb} answered nothing` });
  return res.data;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'request failed';
}
