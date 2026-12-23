import type { Verbs } from '../../src/lib/proposed/client.ts';
import type {
  ApiErrorBody,
  Plan,
  PlanApplyArgs,
  PlanApplyOutput,
  Ref,
} from '../../src/lib/proposed/plan.ts';

export interface Failure {
  failure: { status: number; body: ApiErrorBody };
}

export function fail(status: number, code: string, error: string, field?: string): Failure {
  return {
    failure: { status, body: field === undefined ? { code, error } : { code, error, field } },
  };
}

export function isFailure(value: unknown): value is Failure {
  return typeof value === 'object' && value !== null && 'failure' in value;
}

export type PlanDraft = Omit<Plan, 'id' | 'expiresAtMs'>;

export interface PlanRegistry {
  add: (draft: PlanDraft, apply: () => string) => Plan;
  apply: (args: PlanApplyArgs) => PlanApplyOutput | Failure;
}

export function planRegistry(clock: () => Date): PlanRegistry {
  const pending = new Map<string, { plan: Plan; apply: () => string }>();
  let next = 1;
  let audit = 4100;
  return {
    add(draft, apply) {
      const plan: Plan = {
        ...draft,
        id: `plan-${String(next)}`,
        expiresAtMs: clock().getTime() + 10 * 60_000,
      };
      next += 1;
      pending.set(plan.id, { plan, apply });
      return plan;
    },
    apply({ planId, confirmation }) {
      const entry = pending.get(planId);
      if (!entry) return fail(404, 'plan_expired', 'This plan expired. Preview it again.');
      const { plan } = entry;
      if (plan.refusals.length)
        return fail(409, 'plan_refused', 'This plan has refused steps and cannot run.');
      if (plan.confirmation.kind === 'typed' && confirmation !== plan.confirmation.phrase)
        return fail(
          422,
          'confirmation_mismatch',
          `Type ${plan.confirmation.phrase} exactly to confirm.`,
          'confirmation',
        );
      const result = entry.apply();
      pending.delete(planId);
      audit += 1;
      return { planId, result, auditId: `audit-${String(audit)}`, appliedAtMs: clock().getTime() };
    },
  };
}

export const SYSTEMS = {
  frigg: { id: '0193a6f0-0000-7000-8000-000000000001', name: 'frigg' },
  thor: { id: '0193a6f0-0000-7000-8000-000000000002', name: 'thor' },
  loki: { id: '0193a6f0-0000-7000-8000-000000000003', name: 'loki' },
  willow: { id: '0193a6f0-0000-7000-8000-000000000005', name: 'willow' },
  maple: { id: '0193a6f0-0000-7000-8000-000000000006', name: 'maple' },
  baldur: { id: '0193a6f0-0000-7000-8000-000000000007', name: 'baldur' },
} satisfies Record<string, Ref>;

export type DesignHandlers = {
  [V in keyof Verbs]?: (args: Verbs[V][0]) => Verbs[V][1] | Failure;
};
