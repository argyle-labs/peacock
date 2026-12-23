<script lang="ts">
  import { Badge, Button, Modal, type Tone } from '@peacock/ui-kit';
  import { requiredRole, type Risk, type Verb } from '$lib/control/catalog';
  import type { Applied, Preview } from '$lib/control/verbFlow.svelte';
  import ValueView from './ValueView.svelte';

  let {
    verb,
    preview,
    applied,
    busy,
    error,
    onConfirm,
    onClose,
  }: {
    verb: Verb;
    preview: Preview | null;
    applied: Applied | null;
    busy: boolean;
    error: string | null;
    onConfirm: () => void;
    onClose: () => void;
  } = $props();

  let typed = $state('');

  $effect(() => {
    if (preview) typed = '';
  });

  const risks: Record<Risk, { label: string; tone: Tone }> = {
    low: { label: 'low risk', tone: 'success' },
    medium: { label: 'medium risk', tone: 'info' },
    high: { label: 'high risk', tone: 'error' },
  };

  const phrase = $derived(verb.risk === 'high' ? verb.name : null);

  function confirm(e: SubmitEvent) {
    e.preventDefault();
    if (phrase !== null && typed !== phrase) return;
    onConfirm();
  }
</script>

<Modal open={preview !== null || applied !== null} title={verb.name} onclose={onClose}>
  {#if applied}
    <div class="done">
      <p class="result" role="status">Applied {verb.name}</p>
      <ValueView value={applied.data} />
      <div class="buttons"><Button variant="primary" onclick={onClose}>Done</Button></div>
    </div>
  {:else if preview}
    <form class="plan" onsubmit={confirm}>
      <div class="meta">
        {#if verb.risk}<Badge tone={risks[verb.risk].tone}>{risks[verb.risk].label}</Badge>{/if}
        <span>Needs {requiredRole(verb)}</span>
      </div>
      <h3>Plan</h3>
      {#if preview.kind === 'plan'}
        {@const plan = preview.plan}
        <p class="summary">{plan.summary}</p>
        {#if plan.changes?.length}
          <ol class="steps">
            {#each plan.changes as change, i (i)}
              <li>
                <div class="step-head">
                  <Badge tone="info">{change.action}</Badge>
                  <span class="target">{change.target}</span>
                </div>
                {#if change.detail}<p class="summary">{change.detail}</p>{/if}
              </li>
            {/each}
          </ol>
        {/if}
        {#if !plan.detailed}
          <p class="note">orca describes this verb by its summary and the inputs below.</p>
        {/if}
        <h3>Inputs</h3>
        <ValueView value={plan.inputs} />
      {:else}
        <p class="summary">orca answered the dry run with this preview.</p>
        <ValueView value={preview.data} />
      {/if}
      {#if phrase}
        <label class="typed">
          Type {phrase} to confirm
          <input
            bind:value={typed}
            autocomplete="off"
            spellcheck="false"
            aria-invalid={error ? 'true' : undefined}
          />
        </label>
      {/if}
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="buttons">
        <Button variant="ghost" onclick={onClose}>Cancel</Button>
        <Button
          type="submit"
          variant={verb.risk === 'high' ? 'danger' : 'primary'}
          disabled={busy || (phrase !== null && typed !== phrase)}
        >
          Confirm
        </Button>
      </div>
    </form>
  {/if}
</Modal>

<style>
  .plan,
  .done {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
  h3 {
    margin: 0;
    font-size: var(--text-sm);
  }
  .steps {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .steps li {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .step-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .target {
    font-weight: var(--weight-semibold);
    font-size: var(--text-sm);
  }
  .summary,
  .note {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .result {
    margin: 0;
    font-weight: var(--weight-semibold);
  }
  .typed {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    font-size: var(--text-sm);
  }
  .typed input {
    font-family: var(--font-mono);
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    color: var(--color-text);
  }
  .error {
    margin: 0;
    color: var(--color-error);
    font-size: var(--text-sm);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
