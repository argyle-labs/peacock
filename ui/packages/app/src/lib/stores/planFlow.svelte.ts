import { call, messageOf } from '$lib/proposed/client';
import type { Plan, PlanApplyOutput } from '$lib/proposed/plan';

export interface PlanFlow {
  readonly plan: Plan | null;
  readonly busy: boolean;
  readonly error: string | null;
  readonly previewError: string | null;
  readonly result: PlanApplyOutput | null;
  preview: (request: () => Promise<Plan>) => Promise<void>;
  confirm: (confirmation: string | null) => Promise<void>;
  close: () => void;
}

export function planFlow(onApplied: () => Promise<void>): PlanFlow {
  let plan = $state<Plan | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);
  let previewError = $state<string | null>(null);
  let result = $state<PlanApplyOutput | null>(null);

  return {
    get plan() {
      return plan;
    },
    get busy() {
      return busy;
    },
    get error() {
      return error;
    },
    get previewError() {
      return previewError;
    },
    get result() {
      return result;
    },
    async preview(request) {
      busy = true;
      error = null;
      previewError = null;
      result = null;
      try {
        plan = await request();
      } catch (e) {
        previewError = messageOf(e);
      } finally {
        busy = false;
      }
    },
    async confirm(confirmation) {
      if (!plan) return;
      busy = true;
      error = null;
      try {
        result = await call('plan.apply', { planId: plan.id, confirmation });
        plan = null;
        await onApplied();
      } catch (e) {
        error = messageOf(e);
      } finally {
        busy = false;
      }
    },
    close() {
      plan = null;
      result = null;
      error = null;
    },
  };
}
