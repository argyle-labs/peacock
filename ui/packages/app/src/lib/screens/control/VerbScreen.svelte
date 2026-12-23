<script lang="ts">
  import { Badge, Button } from '@peacock/ui-kit';
  import { requiredRole, type Verb } from '$lib/control/catalog';
  import type { EntityOption } from '$lib/control/entities';
  import type { FormValue } from '$lib/control/form';
  import type { Applied, Preview } from '$lib/control/verbFlow.svelte';
  import FieldEditor from './FieldEditor.svelte';
  import PlanView from './PlanView.svelte';
  import ValueView from './ValueView.svelte';

  export interface VerbView {
    verb: Verb;
    on: string | null;
    allowed: boolean;
    value: FormValue;
    fieldErrors: Record<string, string>;
    error: string | null;
    busy: boolean;
    result: Applied | null;
    preview: Preview | null;
    planError: string | null;
    applied: Applied | null;
  }

  let {
    view,
    loadOptions,
    onChange,
    onSubmit,
    onConfirm,
    onClose,
  }: {
    view: VerbView;
    loadOptions: (entity: string) => Promise<EntityOption[]>;
    onChange: (name: string, value: unknown) => void;
    onSubmit: () => void;
    onConfirm: () => void;
    onClose: () => void;
  } = $props();

  const verb = $derived(view.verb);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onSubmit();
  }
</script>

<section class="screen" aria-label={verb.name}>
  <header>
    <p class="group">{verb.group}{view.on ? ` · ${view.on}` : ''}</p>
    <h1>{verb.name}</h1>
    <div class="badges">
      {#if verb.risk === 'high'}<Badge tone="error">high risk</Badge>{/if}
      {#if verb.mutates}<Badge tone="info">plan first</Badge>{/if}
      <Badge tone="neutral">needs {requiredRole(verb)}</Badge>
    </div>
    {#if verb.description}<p class="description">{verb.description}</p>{/if}
  </header>

  {#if !view.allowed}
    <p class="note" role="status">{verb.name} runs for the {requiredRole(verb)} role.</p>
  {:else}
    <form class="form" onsubmit={submit} novalidate>
      {#each verb.input as prop (prop.name)}
        <FieldEditor
          id={`field-${prop.name}`}
          label={prop.label}
          field={prop.field}
          value={view.value[prop.name]}
          required={prop.required}
          description={prop.description}
          defaultValue={prop.defaultValue}
          error={view.fieldErrors[prop.name] ?? null}
          {loadOptions}
          onchange={v => {
            onChange(prop.name, v);
          }}
        />
      {:else}
        <p class="note">{verb.name} takes no inputs.</p>
      {/each}
      {#if view.error}<p class="error" role="alert">{view.error}</p>{/if}
      <div class="buttons">
        <Button type="submit" variant="primary" disabled={view.busy}>
          {verb.mutates ? 'Preview' : 'Run'}
        </Button>
      </div>
    </form>
  {/if}

  {#if view.result}
    <section class="result" aria-label="Result">
      <h2>Result</h2>
      <ValueView value={view.result.data} />
    </section>
  {/if}
</section>

<PlanView
  {verb}
  preview={view.preview}
  applied={view.applied}
  busy={view.busy}
  error={view.planError}
  {onConfirm}
  {onClose}
/>

<style>
  .screen {
    padding: var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 760px;
  }
  header {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  h1 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0;
    font-size: var(--text-base);
  }
  .group {
    margin: 0;
    font-size: var(--text-xs);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-dim);
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .description,
  .note {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
    white-space: pre-line;
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .result {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
  }
  .error {
    margin: 0;
    color: var(--color-error);
    font-size: var(--text-sm);
  }
  .buttons {
    display: flex;
    gap: var(--space-2);
  }
</style>
