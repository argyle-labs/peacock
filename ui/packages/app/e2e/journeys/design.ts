import type { OrcaMock, Session } from './fixtures.ts';
import { fleetHandlers } from './fleet.ts';
import { mockedHeader } from './mocked.ts';
import { navHandlers } from './nav.ts';
import { networkHandlers, type NetworkApi } from './network.ts';
import {
  actionRegistry,
  draftRegistry,
  fail,
  isFailure,
  planRegistry,
  type DesignHandlers,
} from './plans.ts';
import { serviceHandlers, type ServiceHooks } from './services.ts';
import { storageHandlers, storageLogs, type StorageApi } from './storage.ts';
import { workloadHandlers } from './workloads.ts';

const READ_FOR_EVERYONE = new Set([
  'library.overview',
  'acquire.overview',
  'nav.view',
  'nav.search',
]);

const ADMIN_ROLES = new Set(['admin', 'super-admin']);

function withoutActions(value: unknown): unknown {
  if (Array.isArray(value))
    return value
      .filter(item => !(typeof item === 'object' && item !== null && 'opens' in item))
      .map(withoutActions);
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withoutActions(v)]));
  return value;
}

export function designHandlers(clock: () => Date, session: Session): OrcaMock {
  const plans = planRegistry(clock);
  const actions = actionRegistry(plans);
  const drafts = draftRegistry();
  const network: NetworkApi = {};
  const storage: StorageApi = {};
  const hooks: ServiceHooks = { network, storage };
  const handlers: DesignHandlers = {
    ...storageHandlers(actions, plans, clock, storage),
    ...networkHandlers(actions, plans, clock, network),
    ...serviceHandlers(actions, plans, drafts, clock, hooks),
    ...workloadHandlers(actions, plans, drafts, clock),
    ...fleetHandlers(actions, clock),
    ...navHandlers(() => session.user !== null && ADMIN_ROLES.has(session.user.role)),
    'draft.open': args => drafts.open(args),
    'draft.update': args => drafts.update(args),
    'draft.plan': args => drafts.plan(args),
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
        const admin = session.user !== null && ADMIN_ROLES.has(session.user.role);
        if (!admin && !READ_FOR_EVERYONE.has(verb))
          return {
            status: 403,
            json: { kind: 'forbidden', message: 'Needs admin', code: 'auth.forbidden' },
          };
        const raw: unknown = (handler as (args: unknown) => unknown)(body ?? {});
        const out = admin ? raw : withoutActions(raw);
        const headers = mockedHeader(verb);
        return isFailure(out)
          ? { status: out.failure.status, json: out.failure.body, headers }
          : { json: out, headers };
      },
    ]),
  );
}
