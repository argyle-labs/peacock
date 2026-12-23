import type { OrcaMock } from './fixtures.ts';
import { networkHandlers } from './network.ts';
import { isFailure, planRegistry, type DesignHandlers } from './plans.ts';
import { storageHandlers } from './storage.ts';

export function designHandlers(clock: () => Date): OrcaMock {
  const plans = planRegistry(clock);
  const handlers: DesignHandlers = { ...storageHandlers(plans, clock), ...networkHandlers(plans) };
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
