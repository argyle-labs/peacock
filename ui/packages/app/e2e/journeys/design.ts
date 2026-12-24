import type { OrcaMock } from './fixtures.ts';
import { networkHandlers, type NetworkApi } from './network.ts';
import { actionRegistry, fail, isFailure, planRegistry, type DesignHandlers } from './plans.ts';
import { serviceHandlers, type ServiceHooks } from './services.ts';
import { storageHandlers, storageLogs, type StorageApi } from './storage.ts';

export function designHandlers(clock: () => Date): OrcaMock {
  const plans = planRegistry(clock);
  const actions = actionRegistry(plans);
  const network: NetworkApi = {};
  const storage: StorageApi = {};
  const hooks: ServiceHooks = { network, storage };
  const handlers: DesignHandlers = {
    ...storageHandlers(actions, plans, clock, storage),
    ...networkHandlers(actions, plans, clock, network),
    ...serviceHandlers(actions, plans, clock, hooks),
    'action.plan': args => actions.plan(args),
    'plan.apply': args => plans.apply(args),
    'log.view': ({ subjectId }) =>
      storageLogs(subjectId, clock().getTime()) ??
      hooks.logs?.(subjectId) ??
      fail(404, 'not_found', 'No logs for this subject'),
  };
  return Object.fromEntries(
    Object.entries(handlers).map(([verb, handler]) => [
      `/api/v1/${verb}`,
      (body: unknown) => {
        const out: unknown = (handler as (args: unknown) => unknown)(body ?? {});
        return isFailure(out)
          ? { status: out.failure.status, json: out.failure.body }
          : { json: out };
      },
    ]),
  );
}
