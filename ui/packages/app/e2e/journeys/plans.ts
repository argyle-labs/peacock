import type { Verbs } from '../../src/lib/proposed/client.ts';
import type {
  ActionIntent,
  ActionPlanArgs,
  ActionValues,
  AllowedAction,
  ApiErrorBody,
  ErrorKind,
  PlanConfirmation,
  Created,
  DeclaredSource,
  Draft,
  DraftKind,
  DraftOpenArgs,
  DraftStep,
  FieldProblem,
  DraftValuesArgs,
  EditorKind,
  FieldKind,
  FieldOption,
  FieldValue,
  FormField,
  Plan,
  PlanApplyArgs,
  PlanApplyOutput,
  PlanGroup,
  Ref,
  RefKind,
  Segment,
  Status,
  Target,
  Text,
  Uuid,
} from '../../src/lib/proposed/plan.ts';

export interface Failure {
  failure: { status: number; body: ApiErrorBody };
}

export type FailCode =
  | 'not_found'
  | 'invalid'
  | 'refused'
  | 'plan_expired'
  | 'plan_refused'
  | 'confirmation_mismatch'
  | 'forbidden';

const FAILS: Record<FailCode, { kind: ErrorKind; status: number; code: string }> = {
  not_found: { kind: 'not_found', status: 404, code: 'view.not_found' },
  invalid: { kind: 'invalid', status: 400, code: 'view.invalid' },
  refused: { kind: 'conflict', status: 409, code: 'action.refused' },
  plan_expired: { kind: 'conflict', status: 409, code: 'plan.expired' },
  plan_refused: { kind: 'conflict', status: 409, code: 'plan.refused' },
  confirmation_mismatch: { kind: 'invalid', status: 400, code: 'plan.confirmation' },
  forbidden: { kind: 'forbidden', status: 403, code: 'auth.forbidden' },
};

export function fail(_status: number, code: FailCode, message: string, field?: string): Failure {
  const { kind, status, code: stable } = FAILS[code];
  return {
    failure: {
      status,
      body:
        field === undefined
          ? { kind, message, code: stable }
          : { kind, message, code: stable, field },
    },
  };
}

export function isFailure(value: unknown): value is Failure {
  return typeof value === 'object' && value !== null && 'failure' in value;
}

export function uid(name: string): Uuid {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (const char of name) {
    const code = char.charCodeAt(0);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b ^ code, 0x5bd1e995) >>> 0;
  }
  const hex = (n: number) => n.toString(16).padStart(8, '0');
  const tail = hex(Math.imul(a ^ b, 0x27d4eb2d) >>> 0);
  return `${hex(a)}-${hex(b).slice(0, 4)}-7${hex(b).slice(5, 8)}-8${tail.slice(1, 4)}-${tail.slice(4)}${hex((a ^ b) >>> 0)}`;
}

export const ref = (id: Uuid, kind: RefKind, name: string): Ref => ({ id, kind, name });

export interface Addr {
  addr: string;
}

export const addr = (value: string): Addr => ({ addr: value });

type Part = Ref | Addr | Text | string | number;

const isRef = (part: Part): part is Ref =>
  typeof part === 'object' && !Array.isArray(part) && 'kind' in part;

export function t(strings: TemplateStringsArray, ...parts: Part[]): Text {
  const out: Segment[] = [];
  const push = (text: string) => {
    if (!text) return;
    const last = out.at(-1);
    if (last && 'text' in last) last.text += text;
    else out.push({ text });
  };
  strings.forEach((chunk, i) => {
    push(chunk);
    if (i >= parts.length) return;
    const part = parts[i];
    if (part === undefined) return;
    if (typeof part === 'string') push(part);
    else if (typeof part === 'number') push(part.toLocaleString('en-US'));
    else if (Array.isArray(part))
      for (const segment of part) {
        if ('text' in segment) push(segment.text);
        else out.push(segment);
      }
    else if (isRef(part)) out.push({ ref: { id: part.id, kind: part.kind, name: part.name } });
    else out.push({ addr: part.addr });
  });
  return out;
}

export const txt = (text: string): Text => [{ text }];

export const needAttention = (count: number): string =>
  `${String(count)} ${count === 1 ? 'needs' : 'need'} attention`;

const asText = (value: Text | string): Text => (typeof value === 'string' ? txt(value) : value);

export const plainOf = (text: Text): string =>
  text.map(s => ('text' in s ? s.text : 'ref' in s ? s.ref.name : s.addr)).join('');

export type ChangeKind = 'add' | 'change' | 'remove' | 'keep';

export type PlanRisk = 'low' | 'medium' | 'high' | 'destructive';

const CHANGE_BADGES: Record<ChangeKind, Status> = {
  add: { label: 'add', tone: 'success' },
  change: { label: 'change', tone: 'info' },
  remove: { label: 'remove', tone: 'error' },
  keep: { label: 'keep', tone: 'neutral' },
};

const RISKS: Record<PlanRisk, Status> = {
  low: { label: 'low risk', tone: 'success' },
  medium: { label: 'medium risk', tone: 'info' },
  high: { label: 'high risk', tone: 'warning' },
  destructive: { label: 'destructive', tone: 'error' },
};

export interface ChangeDraft {
  action: ChangeKind;
  provider: string;
  group?: string;
  target: string;
  subject: Text;
  summary: Text;
  before?: Text | null;
  after?: Text | null;
}

export interface PlanDraft {
  tool: string;
  title: Text;
  summary: Text;
  risk: PlanRisk;
  role: string;
  changes: ChangeDraft[];
  refusals?: { subject: Text; reason: Text }[];
  confirmation?: PlanConfirmation;
  rollback?: Text | null;
  permanent?: Text | null;
  config?: Text | null;
  origin?: Text | null;
}

export interface Applied {
  result: Text;
  created: Created;
}

type Outcome = Text | Applied;

const isApplied = (outcome: Outcome): outcome is Applied => !Array.isArray(outcome);

function groupsOf(planId: Uuid, changes: ChangeDraft[]): PlanGroup[] {
  const out: PlanGroup[] = [];
  changes.forEach((change, i) => {
    const title = change.group ?? 'Plan';
    const item = {
      id: uid(`${planId}:change:${String(i)}`),
      badge: CHANGE_BADGES[change.action],
      provider: change.provider,
      subject: change.subject,
      summary: change.summary,
      before: change.before ?? null,
      after: change.after ?? null,
    };
    const last = out.at(-1);
    if (last?.title === title) last.changes.push(item);
    else out.push({ id: uid(`${planId}:group:${String(out.length)}`), title, changes: [item] });
  });
  return out;
}

export interface PlanRegistry {
  add: (draft: PlanDraft, apply: () => Outcome) => Plan;
  apply: (args: PlanApplyArgs) => PlanApplyOutput | Failure;
}

export function planRegistry(clock: () => Date): PlanRegistry {
  const pending = new Map<Uuid, { plan: Plan; apply: () => Outcome }>();
  let next = 1;
  let audit = 4100;
  return {
    add(draft, apply) {
      const id = uid(`plan:${String(next)}`);
      next += 1;
      const plan: Plan = {
        id,
        title: draft.title,
        summary: draft.summary,
        risk: RISKS[draft.risk],
        confirmIntent:
          draft.risk === 'high' || draft.risk === 'destructive' ? 'destructive' : 'primary',
        role: draft.role,
        groups: groupsOf(id, draft.changes),
        refusals: (draft.refusals ?? []).map((refusal, i) => ({
          id: uid(`${id}:refusal:${String(i)}`),
          ...refusal,
        })),
        confirmation: draft.confirmation ?? { kind: 'click' },
        rollback: draft.rollback ?? null,
        permanent: draft.permanent ?? null,
        config: draft.config ?? null,
        origin: draft.origin ?? null,
        expiresAt: clock().getTime() + 10 * 60_000,
      };
      pending.set(plan.id, { plan, apply });
      return plan;
    },
    apply({ planId, confirmation }) {
      const entry = pending.get(planId);
      if (!entry || clock().getTime() >= entry.plan.expiresAt) {
        pending.delete(planId);
        return fail(410, 'plan_expired', 'This plan expired. Preview it again.');
      }
      const { plan } = entry;
      if (plan.refusals.length)
        return fail(409, 'plan_refused', 'This plan has refused steps and cannot run.');
      if (plan.confirmation.kind === 'typed' && confirmation !== plan.confirmation.phrase)
        return fail(
          422,
          'confirmation_mismatch',
          'The typed phrase does not match the one shown above.',
          'confirmation',
        );
      const outcome = entry.apply();
      pending.delete(planId);
      audit += 1;
      return {
        planId,
        result: isApplied(outcome) ? outcome.result : outcome,
        created: isApplied(outcome) ? outcome.created : null,
        auditId: uid(`audit:${String(audit)}`),
        config: plan.config
          ? t`meerkat commit ${uid(`commit:${String(audit)}`).slice(0, 7)} on main`
          : null,
      };
    },
  };
}

export interface FieldDraft {
  id: string;
  label: string;
  kind: FieldKind;
  value: FieldValue;
  required?: boolean;
  options?: FieldOption[];
  columns?: FormField[];
  help?: Text | null;
  masked?: boolean;
  refresh?: boolean;
}

export const field = ({ masked = false, refresh = false, ...draft }: FieldDraft): FormField => ({
  required: false,
  options: [],
  columns: [],
  help: null,
  ...draft,
  behaviors: [...(masked ? ['masked' as const] : []), ...(refresh ? ['refresh' as const] : [])],
});

export interface OptionExtra {
  summary?: Text | string | null;
  available?: boolean;
  reason?: Text | string | null;
}

export const option = (
  value: string,
  label: Text | string,
  extra: OptionExtra = {},
): FieldOption => ({
  value,
  label: asText(label),
  summary: extra.summary === undefined || extra.summary === null ? null : asText(extra.summary),
  available: extra.available ?? true,
  reason: extra.reason === undefined || extra.reason === null ? null : asText(extra.reason),
});

export const status = (label: string, tone: Status['tone']): Status => ({ label, tone });

export const declared = (
  path: string,
  commit: string,
  changedAt: number,
  drift: Status | null = null,
): DeclaredSource => ({ path, commit, changedAt, drift });

export const writes = (path: string): Text => t`Writes ${addr(path)} in meerkat as a commit`;

export interface ActionDef {
  id: string;
  label: Text | string;
  ariaLabel?: Text | string;
  intent?: ActionIntent;
  available?: boolean;
  reason?: Text | string | null;
  form?: { title: Text | string; fields: FormField[] };
  editor?: { editor: EditorKind; subject: Uuid | null };
  draft?: { draft: DraftKind; subject: Uuid | null; step?: string };
  link?: Target;
  plan?: (values: ActionValues) => PlanDraft | Failure;
  apply?: (values: ActionValues) => Outcome;
}

export interface ActionRegistry {
  define: (def: ActionDef) => AllowedAction;
  plan: (args: ActionPlanArgs) => Plan | Failure;
}

export function actionRegistry(plans: PlanRegistry): ActionRegistry {
  const defs = new Map<string, ActionDef>();
  return {
    define(def) {
      defs.set(def.id, def);
      const label = asText(def.label);
      return {
        id: def.id,
        label,
        ariaLabel: def.ariaLabel === undefined ? label : asText(def.ariaLabel),
        intent: def.intent ?? 'secondary',
        available: def.available ?? true,
        reason: def.reason === undefined || def.reason === null ? null : asText(def.reason),
        opens: def.link
          ? { kind: 'link', target: def.link }
          : def.draft
            ? {
                kind: 'draft',
                draft: def.draft.draft,
                subject: def.draft.subject,
                step: def.draft.step ?? null,
              }
            : def.editor
              ? { kind: 'editor', editor: def.editor.editor, subject: def.editor.subject }
              : def.form
                ? { kind: 'form', title: asText(def.form.title), fields: def.form.fields }
                : { kind: 'plan' },
      };
    },
    plan({ actionId, values }) {
      const def = defs.get(actionId);
      if (!def?.plan) return fail(404, 'not_found', 'This action is no longer offered.');
      if (def.available === false)
        return fail(
          409,
          'refused',
          def.reason ? plainOf(asText(def.reason)) : 'This action is not available.',
        );
      const draft = def.plan(values);
      if (isFailure(draft)) return draft;
      const apply = def.apply;
      return plans.add(draft, () => (apply ? apply(values) : draft.summary));
    },
  };
}

export const display = (value: FieldValue): string =>
  Array.isArray(value)
    ? value.map(x => (typeof x === 'string' ? x : Object.values(x).join(' '))).join(', ')
    : String(value);

export const text = (values: ActionValues, id: string): string => {
  const value = values[id];
  return typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
};

export const num = (values: ActionValues, id: string): number | null => {
  const value = values[id];
  return typeof value === 'number'
    ? value
    : typeof value === 'string' && value !== ''
      ? Number(value)
      : null;
};

export const bool = (values: ActionValues, id: string): boolean => values[id] === true;

export const list = (values: ActionValues, id: string): string[] => {
  const value = values[id];
  return Array.isArray(value) ? value.flatMap(v => (typeof v === 'string' ? [v.trim()] : [])) : [];
};

export interface EditSpec {
  id: string;
  noun: string;
  name: Text;
  provider: string;
  tool: string;
  fields: FormField[];
  validate?: (values: ActionValues) => Failure | null;
  save: (values: ActionValues) => void;
  risk?: PlanRisk;
  rollback?: Text;
}

export function editAction(actions: ActionRegistry, spec: EditSpec): AllowedAction {
  return actions.define({
    id: `${spec.id}:edit`,
    label: 'Edit',
    ariaLabel: t`Edit ${spec.noun} ${spec.name}`,
    form: { title: t`Edit ${spec.noun} ${spec.name}`, fields: spec.fields },
    plan(values) {
      const problem = spec.validate?.(values);
      if (problem) return problem;
      const changed = spec.fields.filter(
        f => JSON.stringify(values[f.id] ?? f.value) !== JSON.stringify(f.value),
      );
      if (!changed.length) return fail(422, 'invalid', 'Change at least one value to preview.');
      const shown = (f: FormField, value: FieldValue | undefined): Text => {
        const v = value ?? f.value;
        const raw = Array.isArray(v)
          ? v.map(x => (typeof x === 'string' ? x : Object.values(x).join(' '))).join(', ')
          : typeof v === 'boolean'
            ? v
              ? 'on'
              : 'off'
            : String(v);
        return f.behaviors.includes('masked') ? [{ addr: raw || 'none' }] : txt(raw || 'none');
      };
      return {
        tool: spec.tool,
        title: t`Change ${spec.noun} ${spec.name}`,
        summary: t`${changed.length} settings change on ${spec.provider}`,
        risk: spec.risk ?? 'medium',
        role: 'admin',
        changes: changed.map(f => ({
          action: 'change' as const,
          provider: spec.provider,
          target: `${spec.id}/${f.id}`,
          subject: t`${spec.name} ${f.label.toLowerCase()}`,
          summary: txt(f.label),
          before: shown(f, f.value),
          after: shown(f, values[f.id]),
        })),
        rollback:
          spec.rollback ?? txt('Rollback: the previous values are restored on the provider.'),
      };
    },
    apply(values) {
      spec.save(values);
      return t`${spec.name} is updated on ${spec.provider}`;
    },
  });
}

export interface DeleteSpec {
  id: string;
  noun: string;
  name: Text;
  provider: string;
  tool: string;
  available?: boolean;
  reason?: string | null;
  remove: () => void;
  keeps?: Text;
}

export function deleteAction(actions: ActionRegistry, spec: DeleteSpec): AllowedAction {
  return actions.define({
    id: `${spec.id}:delete`,
    label: 'Delete',
    ariaLabel: t`Delete ${spec.noun} ${spec.name}`,
    intent: 'destructive',
    available: spec.available ?? true,
    reason: spec.reason ?? null,
    plan: () => ({
      tool: spec.tool,
      title: t`Delete ${spec.noun} ${spec.name}`,
      summary: t`Removes ${spec.name} from ${spec.provider}`,
      risk: 'high',
      role: 'admin',
      changes: [
        {
          action: 'remove',
          provider: spec.provider,
          target: spec.id,
          subject: spec.name,
          summary: spec.keeps ?? t`The ${spec.noun} is removed`,
        },
      ],
      rollback: txt('Rollback: recreate it from the audit record of this change.'),
    }),
    apply() {
      spec.remove();
      return t`${spec.name} is deleted from ${spec.provider}`;
    },
  });
}

export interface CreateSpec {
  id: string;
  noun: string;
  label: string;
  provider: string;
  tool: string;
  fields: FormField[];
  available?: boolean;
  reason?: string | null;
  validate?: (values: ActionValues) => Failure | null;
  describe: (values: ActionValues) => Text;
  create: (values: ActionValues) => void;
}

export function createAction(actions: ActionRegistry, spec: CreateSpec): AllowedAction {
  return actions.define({
    id: `${spec.id}:create`,
    label: spec.label,
    available: spec.available ?? true,
    reason: spec.reason ?? null,
    form: { title: spec.label, fields: spec.fields },
    plan(values) {
      const problem = spec.validate?.(values);
      if (problem) return problem;
      const name = spec.describe(values);
      return {
        tool: spec.tool,
        title: t`Add ${spec.noun} ${name}`,
        summary: t`Adds ${name} on ${spec.provider}`,
        risk: 'medium',
        role: 'admin',
        changes: [
          {
            action: 'add',
            provider: spec.provider,
            target: `${spec.id}/new`,
            subject: name,
            summary: txt(`New ${spec.noun}`),
            after: name,
          },
        ],
        rollback: t`Rollback: delete ${name}.`,
      };
    },
    apply(values) {
      spec.create(values);
      return t`${spec.describe(values)} is on ${spec.provider}`;
    },
  });
}

const system = (key: string, name: string): Ref =>
  ref(`0193a6f0-0000-7000-8000-${key}`, 'system', name);

export const SYSTEMS = {
  frigg: system('000000000001', 'frigg'),
  thor: system('000000000002', 'thor'),
  loki: system('000000000003', 'loki'),
  willow: system('000000000005', 'willow'),
  maple: system('000000000006', 'maple'),
  baldur: system('000000000007', 'baldur'),
} satisfies Record<string, Ref>;

export const provider = (name: string): Ref => ref(uid(`provider:${name}`), 'provider', name);

export type DesignHandlers = {
  [V in keyof Verbs]?: (args: Verbs[V][0]) => Verbs[V][1] | Failure;
};

export interface DraftShape {
  title: Text;
  sequential: boolean;
  steps: Omit<DraftStep, 'reachable'>[];
  values: ActionValues;
}

export interface DraftSource {
  open: (subjectId: Uuid | null) => ActionValues | Failure;
  render: (values: ActionValues, subjectId: Uuid | null) => DraftShape;
  check: (values: ActionValues, subjectId: Uuid | null) => FieldProblem[];
  plan: (values: ActionValues, subjectId: Uuid | null) => Plan | Failure;
}

export interface DraftRegistry {
  register: (kind: DraftKind, source: DraftSource) => void;
  open: (args: DraftOpenArgs) => Draft | Failure;
  update: (args: DraftValuesArgs) => Draft | Failure;
  plan: (args: DraftValuesArgs) => Plan | Failure;
}

interface OpenDraft {
  kind: DraftKind;
  subjectId: Uuid | null;
  step: string;
  furthest: number;
}

export function draftRegistry(): DraftRegistry {
  const sources = new Map<DraftKind, DraftSource>();
  const open = new Map<Uuid, OpenDraft>();
  let next = 1;
  const entryOf = (draftId: Uuid) => {
    const entry = open.get(draftId);
    const source = entry ? sources.get(entry.kind) : undefined;
    return entry && source ? { entry, source } : null;
  };
  const build = (
    id: Uuid,
    entry: OpenDraft,
    shape: DraftShape,
    problems: FieldProblem[],
  ): Draft => {
    const index = Math.max(
      0,
      shape.steps.findIndex(s => s.id === entry.step),
    );
    const after = shape.steps[index + 1];
    const before = shape.steps[index - 1];
    return {
      id,
      title: shape.title,
      step: shape.steps[index]?.id ?? '',
      steps: shape.steps.map((s, i) => ({
        ...s,
        reachable: !shape.sequential || i <= entry.furthest,
      })),
      values: shape.values,
      problems,
      next: shape.sequential && after ? { step: after.id, label: 'Next' } : null,
      back: shape.sequential && before ? { step: before.id, label: 'Back' } : null,
      preview: shape.sequential && after ? null : 'Preview plan',
    };
  };
  return {
    register(kind, source) {
      sources.set(kind, source);
    },
    open({ draft, subjectId, step }) {
      const source = sources.get(draft);
      if (!source) return fail(404, 'not_found', 'This editor is not offered.');
      const values = source.open(subjectId);
      if (isFailure(values)) return values;
      const id = uid(`draft:${String(next)}`);
      next += 1;
      const shape = source.render(values, subjectId);
      const entry: OpenDraft = {
        kind: draft,
        subjectId,
        step: step ?? shape.steps[0]?.id ?? '',
        furthest: shape.sequential ? 0 : shape.steps.length,
      };
      open.set(id, entry);
      return build(id, entry, shape, []);
    },
    update({ draftId, values, step }) {
      const found = entryOf(draftId);
      if (!found) return fail(410, 'plan_expired', 'This editor expired. Open it again.');
      const { entry, source } = found;
      const shape = source.render(values, entry.subjectId);
      const from = shape.steps.findIndex(s => s.id === entry.step);
      const to = shape.steps.findIndex(s => s.id === step);
      if (to > from) {
        const fields = new Set(shape.steps[from]?.fields.map(f => f.id) ?? []);
        const problems = source
          .check(shape.values, entry.subjectId)
          .filter(p => fields.has(p.field));
        if (problems.length) return build(draftId, entry, shape, problems);
      }
      if (to >= 0 && (!shape.sequential || to <= entry.furthest + 1)) {
        entry.step = step;
        entry.furthest = Math.max(entry.furthest, to);
      }
      return build(draftId, entry, shape, []);
    },
    plan({ draftId, values }) {
      const found = entryOf(draftId);
      if (!found) return fail(410, 'plan_expired', 'This editor expired. Open it again.');
      return found.source.plan(values, found.entry.subjectId);
    },
  };
}
