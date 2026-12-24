import { client } from '$lib/client/client.gen';
import { noteMocked } from '$lib/stores/mocked.svelte';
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
  FilterArgs,
  NodeArgs,
  PluginIdArgs,
  SeamPage,
  TopologyView,
  WorkloadIdArgs,
} from './page';
import type {
  ActionPlanArgs,
  ApiErrorBody,
  ApiErrorCode,
  Draft,
  DraftOpenArgs,
  DraftValuesArgs,
  LogArgs,
  LogView,
  Plan,
  PlanApplyArgs,
  PlanApplyOutput,
} from './plan';
import type { NavResults, NavSearchArgs, NavView } from './nav';
import type { ServiceIdArgs, ServiceList, ServiceView } from './service';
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
  'nav.view': [EmptyArgs, NavView];
  'nav.search': [NavSearchArgs, NavResults];
  'plan.apply': [PlanApplyArgs, PlanApplyOutput];
  'action.plan': [ActionPlanArgs, Plan];
  'log.view': [LogArgs, LogView];
  'draft.open': [DraftOpenArgs, Draft];
  'draft.update': [DraftValuesArgs, Draft];
  'draft.plan': [DraftValuesArgs, Plan];
  'topology.view': [FilterArgs, TopologyView];
  'topology.node': [NodeArgs, SeamPage];
  'workload.overview': [ScopeArgs, SeamPage];
  'workload.view': [WorkloadIdArgs, SeamPage];
  'backup.overview': [EmptyArgs, SeamPage];
  'account.overview': [EmptyArgs, SeamPage];
  'library.overview': [EmptyArgs, SeamPage];
  'acquire.overview': [EmptyArgs, SeamPage];
  'notify.overview': [EmptyArgs, SeamPage];
  'secret.overview': [EmptyArgs, SeamPage];
  'plugin.overview': [EmptyArgs, SeamPage];
  'plugin.view': [PluginIdArgs, SeamPage];
  'rollout.overview': [EmptyArgs, SeamPage];
  'change.overview': [EmptyArgs, SeamPage];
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
  'service.overview': [EmptyArgs, ServiceList];
  'service.view': [ServiceIdArgs, ServiceView];
}

export type Verb = keyof Verbs;

export type SeamVerb = {
  [K in Verb]: Verbs[K][1] extends SeamPage ? K : never;
}[Verb];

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
  noteMocked(res.response?.headers.get('x-orca-mocked') ?? null);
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
