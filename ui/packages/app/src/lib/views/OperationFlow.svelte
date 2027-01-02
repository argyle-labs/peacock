<script lang="ts">
  import { Button, ConfirmDialog, Form, Modal, Notice, TextField, type Row } from '@peacock/ui-kit';
  import { onMount, untrack } from 'svelte';
  import { toast } from '$lib/stores/notifications';
  import type { ResourceView, ViewsDocument } from './document';
  import {
    bodyOf,
    isEmptyBody,
    problemsIn,
    refusedField,
    startingValues,
    type Problems,
  } from './form';
  import FormFields from './FormFields.svelte';
  import { sameRow } from './news';
  import PlanDetails from './PlanDetails.svelte';
  import RefusalNotice from './RefusalNotice.svelte';
  import ResultDetails from './ResultDetails.svelte';
  import { idOf } from './value';
  import {
    applyPlan,
    send,
    type Operation,
    type Outcome,
    type Refusal,
    type Written,
  } from './write';

  /** Takes one write from its form, through its plan and a confirmation, to its result. */
  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    operation: Operation;
    latest: Row | undefined;
    gone: boolean;
    onapplied: (operation: Operation, value: unknown) => void | Promise<void>;
    onclose: () => void;
  }
  let { document, view, operation: opened, latest, gone, onapplied, onclose }: Props = $props();

  let operation = $state.raw(untrack(() => opened));

  const hasForm = untrack(() => operation.fields.length > 0);
  let step = $state<'form' | 'asking' | 'confirm' | 'refused' | 'result'>(
    hasForm ? 'form' : 'asking',
  );
  let values = $state(untrack(() => startingValues(operation.fields, operation.from)));
  let problems = $state.raw<Problems>({});
  let notice = $state<string>();
  let refusal = $state.raw<Refusal | null>(null);
  /** What the dry run answered; absent when the operation cannot be planned. */
  let preview = $state.raw<Written | null>(null);
  let result = $state.raw<unknown>(null);
  let phrase = $state('');
  let form = $state<HTMLElement>();
  let applying = $state(false);

  const plan = $derived(preview?.kind === 'plan' ? preview.plan : null);
  const typed = $derived(plan?.confirmation?.kind === 'typed' ? plan.confirmation : null);
  // orca checks a typed phrase only on a plan it kept.
  const unchecked = $derived(typed !== null && !plan?.planId);
  const blocked = $derived(unchecked || (plan?.refusals ?? []).length > 0);

  const valuesOf = (item: Row | undefined) => startingValues(operation.fields, item);
  /** The item changed in something this form edits, other than by this form. */
  const overtaken = $derived(
    !applying &&
      operation.from !== undefined &&
      latest !== undefined &&
      !sameRow(valuesOf(latest), valuesOf(operation.from)),
  );

  function startAgain() {
    operation = { ...operation, from: latest };
    values = valuesOf(latest);
    problems = {};
    refusal = null;
    notice = undefined;
    step = 'form';
  }

  onMount(() => {
    if (!hasForm) void prepare();
  });

  const body = () =>
    operation.method === 'DELETE' ? undefined : bodyOf(operation, $state.snapshot(values));

  async function submit() {
    notice = undefined;
    refusal = null;
    problems = problemsIn(operation.fields, $state.snapshot(values));
    if (Object.keys(problems).length > 0) {
      showProblem();
      return;
    }
    if (operation.sends === 'changes' && isEmptyBody(body() ?? {})) {
      notice = 'Nothing has changed.';
      return;
    }
    await prepare();
  }

  async function prepare() {
    if (!operation.plannable) {
      step = 'confirm';
      return;
    }
    const outcome = await send(operation, body(), true);
    if (!outcome.ok) {
      refuse(outcome.refusal);
      return;
    }
    preview = outcome.written;
    phrase = '';
    step = 'confirm';
  }

  async function apply() {
    applying = true;
    await write();
    applying = false;
  }

  async function write() {
    refusal = null;
    const outcome: Outcome = plan?.planId
      ? await applyPlan(plan.planId, typed ? phrase : undefined)
      : await send(operation, body(), false);
    if (!outcome.ok) {
      refuse(outcome.refusal);
      return;
    }
    const value = outcome.written.kind === 'applied' ? outcome.written.value : undefined;
    toast.success(`${operation.title}: done`);
    await onapplied(operation, value);
    if (showsResult(value)) {
      result = value;
      step = 'result';
    } else onclose();
  }

  /** An action can answer something shown only once, such as a token; an item is on its page already. */
  function showsResult(value: unknown): boolean {
    if (!view.actions.some(action => action.name === operation.key)) return false;
    if (typeof value !== 'object' || value === null) return value != null;
    return (
      Object.keys(value).length > 0 && idOf(view, value as Record<string, unknown>) !== operation.id
    );
  }

  function refuse(refused: Refusal) {
    problems = refusedField(operation.fields, refused.message);
    const beside = Object.keys(problems).length > 0;
    refusal = beside ? null : refused;
    if (hasForm) step = 'form';
    else step = 'refused';
    if (beside) showProblem();
  }

  function showProblem() {
    requestAnimationFrame(() => {
      form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

  function back() {
    if (hasForm) step = 'form';
    else onclose();
  }

  const closeFrom = (from: typeof step) => () => {
    if (step === from) onclose();
  };
</script>

{#snippet changes()}
  <div role="status">
    {#if gone && !applying}
      <Notice
        tone="warning"
        title="This was deleted while you had it open"
        description="What you entered is still here."
      />
    {:else if overtaken}
      <Notice
        tone="warning"
        title="This changed while you had it open"
        description="What you entered is still here."
      >
        {#snippet actions()}
          <Button onclick={startAgain}>Discard my input and reload</Button>
        {/snippet}
      </Notice>
    {/if}
  </div>
{/snippet}

<Modal open={step === 'form'} title={operation.title} onclose={closeFrom('form')}>
  <div bind:this={form}>
    <Form onsubmit={submit} ariaLabel={operation.title} novalidate error={notice}>
      {#if operation.description}<p>{operation.description}</p>{/if}
      {#if step === 'form'}{@render changes()}{/if}
      {#if refusal}<RefusalNotice {refusal} access={operation.access} />{/if}
      <FormFields {document} fields={operation.fields} bind:values {problems} />
      {#snippet footer(working: boolean)}
        <Button disabled={working} onclick={onclose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={working}>Continue</Button>
      {/snippet}
    </Form>
  </div>
</Modal>

<ConfirmDialog
  open={step === 'confirm'}
  title="{operation.title}?"
  confirmLabel={operation.destructive ? 'Delete' : 'Apply'}
  danger={operation.destructive || plan?.risk === 'high'}
  {blocked}
  onconfirm={apply}
  oncancel={back}
>
  {#if step === 'confirm'}{@render changes()}{/if}
  {#if plan}
    <PlanDetails {plan} />
  {:else if preview?.kind === 'applied'}
    <Notice tone="warning" title="orca answered the preview without a plan" />
    <ResultDetails value={preview.value} />
  {:else}
    <Notice tone="warning" title="orca cannot preview this operation" />
  {/if}
  {#if unchecked}
    <Notice
      tone="error"
      title="This cannot be confirmed here"
      description="It needs a typed phrase, and orca did not keep the plan that would check it."
    />
  {:else if typed}
    <TextField label="Type {typed.phrase} to confirm" required bind:value={phrase} />
  {/if}
</ConfirmDialog>

<Modal open={step === 'refused'} title={operation.title} onclose={closeFrom('refused')}>
  {#if step === 'refused' && refusal}
    <RefusalNotice {refusal} access={operation.access} />
  {/if}
</Modal>

<Modal open={step === 'result'} title={operation.title} onclose={closeFrom('result')}>
  <ResultDetails value={result} />
</Modal>

<style>
  p {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
</style>
