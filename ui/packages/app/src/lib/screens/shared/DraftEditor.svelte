<script lang="ts">
  import { Badge, Button } from '@peacock/ui-kit';
  import type { ActionValues, Draft, FieldProblem, FieldValue } from '$lib/proposed/plan';
  import { useActionFlow } from '$lib/stores/actionFlow.svelte';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import FormFields from './FormFields.svelte';

  let { draft }: { draft: Draft } = $props();

  const flow = useActionFlow();

  let values = $state<ActionValues>({});
  let typed: ActionValues = {};
  let openedId = '';

  $effect(() => {
    if (draft.id !== openedId) {
      openedId = draft.id;
      typed = {};
    }
    values = { ...structuredClone($state.snapshot(draft.values)), ...typed };
  });

  const current = $derived(draft.steps.find(s => s.id === draft.step) ?? null);
  const planProblem = $derived(flow.previewError);
  const problems = $derived<FieldProblem[]>(
    planProblem?.field
      ? [...draft.problems, { field: planProblem.field, message: planProblem.message }]
      : draft.problems,
  );
  const general = $derived(planProblem && !planProblem.field ? planProblem.message : null);

  function go(step: string) {
    typed = {};
    flow.updateDraft($state.snapshot(values), step);
  }

  function change(id: string, value: FieldValue, refresh: boolean) {
    values = { ...values, [id]: value };
    typed = { ...typed, [id]: value };
    if (refresh) go(draft.step);
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (draft.next) go(draft.next.step);
    else flow.previewDraft($state.snapshot(values));
  }
</script>

<form class="draft" onsubmit={submit} aria-label={plain(draft.title)}>
  <nav class="steps" aria-label="Steps">
    {#each draft.steps as s, i (s.id)}
      <button
        type="button"
        class="step"
        aria-current={s.id === draft.step ? 'step' : undefined}
        disabled={!s.reachable}
        onclick={() => {
          if (s.id !== draft.step) go(s.id);
        }}>{i + 1}. {s.label}</button
      >
    {/each}
  </nav>
  {#if current}
    {#if current.providers.length}
      <ul class="providers" aria-label="Providers">
        {#each current.providers as p (p.id)}<li><Badge>{nameOf(p)}</Badge></li>{/each}
      </ul>
    {/if}
    <FormFields fields={current.fields} {values} {problems} onchange={change} />
  {/if}
  {#if general}<p class="sn-error" role="alert">{general}</p>{/if}
  <div class="sn-actions">
    <Button
      variant="ghost"
      onclick={() => {
        flow.closeDraft();
      }}>Cancel</Button
    >
    {#if draft.back}
      {@const back = draft.back}
      <Button
        onclick={() => {
          go(back.step);
        }}>{back.label}</Button
      >
    {/if}
    <Button type="submit" variant="primary" disabled={flow.busy}
      >{draft.next ? draft.next.label : (draft.preview ?? '')}</Button
    >
  </div>
</form>

<style>
  .draft {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .steps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .step {
    background: transparent;
    border: 1px solid var(--color-border);
    border-radius: 999px;
    color: var(--color-text-muted);
    cursor: pointer;
    font: inherit;
    font-size: var(--text-xs);
    padding: var(--space-1) var(--space-3);
  }
  .step[aria-current='step'] {
    background: var(--color-accent);
    border-color: var(--color-accent);
    color: var(--color-bg);
  }
  .step:disabled {
    cursor: default;
    opacity: 0.5;
  }
  .providers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
