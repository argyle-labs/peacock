import { getContext, setContext } from 'svelte';
import { ApiError, call, messageOf } from '$lib/proposed/client';
import type { AllowedAction, ErrorKind, Plan, PlanApplyOutput } from '$lib/proposed/plan';

export interface Problem {
  message: string;
  kind: ErrorKind;
  code: string | null;
  field: string | null;
}

export interface OpenSteps {
  action: AllowedAction;
  reason: string;
  steps: { title: string; detail: string; command: string | null }[];
}

export interface ActionFlow {
  readonly plan: Plan | null;
  readonly busy: boolean;
  readonly result: PlanApplyOutput | null;
  readonly steps: OpenSteps | null;
  readonly previewError: Problem | null;
  readonly applyError: Problem | null;
  run: (action: AllowedAction) => void;
  preview: (request: () => Promise<Plan>) => Promise<void>;
  confirm: (confirmation: string | null) => void;
  again: () => void;
  close: () => void;
  clearError: () => void;
}

function problemOf(e: unknown): Problem {
  return e instanceof ApiError
    ? { message: e.message, kind: e.kind, code: e.code, field: e.field }
    : { message: messageOf(e), kind: 'internal', code: null, field: null };
}

export function actionFlow(onApplied: (result: PlanApplyOutput) => Promise<void>): ActionFlow {
  let plan = $state<Plan | null>(null);
  let busy = $state(false);
  let result = $state<PlanApplyOutput | null>(null);
  let steps = $state<OpenSteps | null>(null);
  let previewError = $state<Problem | null>(null);
  let applyError = $state<Problem | null>(null);
  let last: (() => Promise<Plan>) | null = null;

  async function preview(request: () => Promise<Plan>) {
    last = request;
    busy = true;
    previewError = null;
    applyError = null;
    result = null;
    try {
      plan = await request();
    } catch (e) {
      previewError = problemOf(e);
    } finally {
      busy = false;
    }
  }

  async function confirm(confirmation: string | null) {
    const current = plan;
    if (!current) return;
    busy = true;
    applyError = null;
    try {
      const applied = await call('plan.apply', { planId: current.id, confirmation });
      result = applied;
      plan = null;
      await onApplied(applied);
    } catch (e) {
      applyError = problemOf(e);
    } finally {
      busy = false;
    }
  }

  return {
    get plan() {
      return plan;
    },
    get busy() {
      return busy;
    },
    get result() {
      return result;
    },
    get steps() {
      return steps;
    },
    get previewError() {
      return previewError;
    },
    get applyError() {
      return applyError;
    },
    run(action) {
      if (!action.available) return;
      previewError = null;
      const opens = action.opens;
      if (opens.kind === 'plan') {
        const offerId = opens.offer;
        void preview(() => call('action.plan', { offerId }));
      } else if (opens.kind === 'steps') {
        steps = { action, reason: opens.reason, steps: opens.steps };
      }
    },
    preview,
    confirm(confirmation) {
      void confirm(confirmation);
    },
    again() {
      const request = last;
      plan = null;
      if (request) void preview(request);
    },
    close() {
      plan = null;
      result = null;
      steps = null;
      applyError = null;
      previewError = null;
    },
    clearError() {
      previewError = null;
    },
  };
}

const KEY = Symbol('actionFlow');

export function provideActionFlow(flow: ActionFlow): ActionFlow {
  return setContext(KEY, flow);
}

export function useActionFlow(): ActionFlow {
  const flow = getContext<ActionFlow | undefined>(KEY);
  if (!flow) throw new Error('useActionFlow needs provideActionFlow in a parent');
  return flow;
}
