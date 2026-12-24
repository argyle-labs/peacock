import { getContext, setContext } from 'svelte';
import { ApiError, call, messageOf } from '$lib/proposed/client';
import type {
  ActionValues,
  AllowedAction,
  ApiErrorCode,
  EditorKind,
  FormField,
  Plan,
  PlanApplyOutput,
  Text,
  Uuid,
} from '$lib/proposed/plan';

export interface Problem {
  message: string;
  code: ApiErrorCode;
  field: string | null;
}

export interface OpenForm {
  action: AllowedAction;
  title: Text;
  fields: FormField[];
}

export interface OpenEditor {
  editor: EditorKind;
  subject: Uuid | null;
  action: AllowedAction;
}

export interface ActionFlow {
  readonly plan: Plan | null;
  readonly busy: boolean;
  readonly result: PlanApplyOutput | null;
  readonly form: OpenForm | null;
  readonly editor: OpenEditor | null;
  readonly previewError: Problem | null;
  readonly applyError: Problem | null;
  run: (action: AllowedAction) => void;
  preview: (request: () => Promise<Plan>) => Promise<void>;
  submitForm: (values: ActionValues) => void;
  confirm: (confirmation: string | null) => void;
  again: () => void;
  close: () => void;
  closeEditor: () => void;
  clearError: () => void;
}

function problemOf(e: unknown): Problem {
  return e instanceof ApiError
    ? { message: e.message, code: e.code, field: e.field }
    : { message: messageOf(e), code: 'unexpected', field: null };
}

export function actionFlow(onApplied: (result: PlanApplyOutput) => Promise<void>): ActionFlow {
  let plan = $state<Plan | null>(null);
  let busy = $state(false);
  let result = $state<PlanApplyOutput | null>(null);
  let form = $state<OpenForm | null>(null);
  let editor = $state<OpenEditor | null>(null);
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
      form = null;
      editor = null;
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
    get form() {
      return form;
    },
    get editor() {
      return editor;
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
      if (opens.kind === 'plan')
        void preview(() => call('action.plan', { actionId: action.id, values: {} }));
      else if (opens.kind === 'form') form = { action, title: opens.title, fields: opens.fields };
      else if (opens.kind === 'editor')
        editor = { editor: opens.editor, subject: opens.subject, action };
    },
    preview,
    submitForm(values) {
      const open = form;
      if (open) void preview(() => call('action.plan', { actionId: open.action.id, values }));
    },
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
      form = null;
      applyError = null;
      previewError = null;
    },
    closeEditor() {
      editor = null;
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
