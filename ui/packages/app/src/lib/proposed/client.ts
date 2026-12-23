import { client } from '$lib/client/client.gen';
import type {
  DnsRecordPlanArgs,
  DnsView,
  EntityArgs,
  EntityRoutes,
  InterfaceList,
  InterfacePlanArgs,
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
import type { ApiErrorBody, Plan, PlanApplyArgs, PlanApplyOutput } from './plan';
import type {
  ConflictResolveArgs,
  DiskList,
  DiskPlanArgs,
  MountContextArgs,
  MountDetail,
  MountIdArgs,
  MountList,
  MountRankArgs,
  MountSourceArgs,
  ReplicationDetail,
  ReplicationIdArgs,
  ReplicationList,
  ScopeArgs,
  SourceProbe,
  StorageOverview,
} from './storage';

export type EmptyArgs = Record<string, never>;

export interface Verbs {
  'plan.apply': [PlanApplyArgs, PlanApplyOutput];
  'storage.overview': [ScopeArgs, StorageOverview];
  'storage.disk.list': [ScopeArgs, DiskList];
  'storage.disk.plan': [DiskPlanArgs, Plan];
  'storage.mount.summary': [ScopeArgs, MountList];
  'storage.mount.view': [MountIdArgs, MountDetail];
  'storage.mount.rank': [MountRankArgs, Plan];
  'storage.mount.failover': [MountSourceArgs, Plan];
  'storage.mount.probe': [MountSourceArgs, SourceProbe];
  'storage.mount.context.plan': [MountContextArgs, Plan];
  'storage.mount.repair': [MountIdArgs, Plan];
  'storage.replication.summary': [ScopeArgs, ReplicationList];
  'storage.replication.view': [ReplicationIdArgs, ReplicationDetail];
  'storage.replication.verify': [ReplicationIdArgs, ReplicationDetail];
  'storage.replication.promote': [ReplicationIdArgs, Plan];
  'storage.replication.conflict.resolve': [ConflictResolveArgs, ReplicationDetail];
  'route.index': [EmptyArgs, RouteIndex];
  'route.view': [EntityArgs, EntityRoutes];
  'route.plan': [RoutePlanArgs, Plan];
  'route.repair': [EntityArgs, Plan];
  'network.interface.list': [SystemArgs, InterfaceList];
  'network.interface.plan': [InterfacePlanArgs, Plan];
  'network.router.view': [RouterArgs, RouterView];
  'dns.view': [EmptyArgs, DnsView];
  'dns.record.plan': [DnsRecordPlanArgs, Plan];
  'dns.resolve': [ResolveArgs, Resolution];
  'network.migration.options': [EmptyArgs, MigrationOptions];
  'network.migration.plan': [MigrationPlanArgs, MigrationView];
  'network.migration.view': [MigrationIdArgs, MigrationView];
  'network.migration.stage': [MigrationIdArgs, MigrationView];
  'network.migration.cutover': [MigrationIdArgs, Plan];
  'network.migration.rollback': [MigrationIdArgs, MigrationView];
}

export type Verb = keyof Verbs;

export class ApiError extends Error {
  code: string;
  field: string | null;

  constructor(body: ApiErrorBody) {
    super(body.error);
    this.code = body.code;
    this.field = body.field ?? null;
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'error' in value &&
    typeof value.error === 'string'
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
