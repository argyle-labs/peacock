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
  CredentialArgs,
  FilterArgs,
  NodeArgs,
  PluginIdArgs,
  RevealedCredential,
  SeamPage,
  TopologyView,
  WorkloadIdArgs,
} from './page';
import type {
  ActionPlanArgs,
  ApiErrorBody,
  ErrorKind,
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
  'home.view': [EmptyArgs, SeamPage];
  'account.credentials': [EmptyArgs, SeamPage];
  'account.credential.reveal': [CredentialArgs, RevealedCredential];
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
  kind: ErrorKind;
  code: string | null;
  field: string | null;

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.kind = body.kind;
    this.code = body.code ?? null;
    this.field = body.field ?? null;
  }
}

const KINDS: ReadonlySet<string> = new Set<ErrorKind>([
  'not_found',
  'invalid',
  'unauthorized',
  'forbidden',
  'conflict',
  'timeout',
  'unavailable',
  'internal',
]);

const optionalString = (value: object, key: string) =>
  !(key in value) || typeof (value as Record<string, unknown>)[key] === 'string';

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    typeof value.kind === 'string' &&
    KINDS.has(value.kind) &&
    'message' in value &&
    typeof value.message === 'string' &&
    optionalString(value, 'code') &&
    optionalString(value, 'field')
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
      isErrorBody(res.error) ? res.error : { kind: 'internal', message: `${verb} failed` },
    );
  }
  if (res.data === undefined)
    throw new ApiError({ kind: 'internal', message: `${verb} answered nothing` });
  return res.data;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'request failed';
}
