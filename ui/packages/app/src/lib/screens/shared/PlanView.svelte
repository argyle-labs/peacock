<script lang="ts">
  import { Badge, Button, Modal, type Tone } from '@peacock/ui-kit';
  import type { ChangeKind, Plan, PlanApplyOutput, PlanRisk } from '$lib/proposed/plan';
  import Addr from './Addr.svelte';

  let {
    plan,
    busy,
    error,
    result,
    onConfirm,
    onClose,
  }: {
    plan: Plan | null;
    busy: boolean;
    error: string | null;
    result: PlanApplyOutput | null;
    onConfirm: (confirmation: string | null) => void;
    onClose: () => void;
  } = $props();

  let typed = $state('');

  $effect(() => {
    if (plan) typed = '';
  });

  const risks: Record<PlanRisk, { label: string; tone: Tone }> = {
    low: { label: 'low risk', tone: 'success' },
    medium: { label: 'medium risk', tone: 'info' },
    high: { label: 'high risk', tone: 'warning' },
    destructive: { label: 'destructive', tone: 'error' },
  };
  const changes: Record<ChangeKind, { label: string; tone: Tone }> = {
    add: { label: 'add', tone: 'success' },
    change: { label: 'change', tone: 'info' },
    remove: { label: 'erase', tone: 'error' },
    keep: { label: 'keep', tone: 'neutral' },
  };

  function confirm(e: SubmitEvent) {
    e.preventDefault();
    if (!plan) return;
    onConfirm(plan.confirmation.kind === 'typed' ? typed : null);
  }
</script>

<Modal open={plan !== null || result !== null} title={plan?.title ?? 'Done'} onclose={onClose}>
  {#if result}
    <div class="done">
      <p class="result" role="status">{result.result}</p>
      <p class="audit">Audit record {result.auditId}</p>
      <div class="buttons"><Button variant="primary" onclick={onClose}>Done</Button></div>
    </div>
  {:else if plan}
    <form class="plan" onsubmit={confirm}>
      <div class="meta">
        <Badge tone={risks[plan.risk].tone}>{risks[plan.risk].label}</Badge>
        <span>Needs {plan.role}</span>
      </div>
      <h3>Plan</h3>
      <ol class="steps">
        {#each plan.steps as step, i (i)}
          <li>
            <div class="step-head">
              <Badge tone={changes[step.change].tone}>{changes[step.change].label}</Badge>
              <span class="target">{step.target}</span>
              <span class="provider">{step.provider}</span>
            </div>
            <p class="summary">{step.summary}</p>
            {#if step.before !== null || step.after !== null}
              <p class="diff">
                <Addr value={step.before ?? '—'} />
                <span aria-hidden="true">→</span>
                <Addr value={step.after ?? '—'} />
              </p>
            {/if}
          </li>
        {/each}
      </ol>
      {#if plan.refusals.length}
        <h3>Refused</h3>
        <ul class="refusals">
          {#each plan.refusals as refusal (refusal.item)}
            <li><span class="target">{refusal.item}</span><span>{refusal.reason}</span></li>
          {/each}
        </ul>
      {/if}
      <p class="rollback">
        {plan.rollback
          ? `Rollback: ${plan.rollback}`
          : 'Permanent: the erased data is gone for good.'}
      </p>
      {#if plan.confirmation.kind === 'typed'}
        <label class="typed">
          Type {plan.confirmation.phrase} to confirm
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
        <Button variant="ghost" onclick={onClose}
          >{plan.refusals.length ? 'Close' : 'Cancel'}</Button
        >
        {#if !plan.refusals.length}
          <Button
            type="submit"
            variant={plan.risk === 'destructive' || plan.risk === 'high' ? 'danger' : 'primary'}
            disabled={busy || (plan.confirmation.kind === 'typed' && typed === '')}
          >
            Confirm
          </Button>
        {/if}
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
  .steps,
  .refusals {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .steps li,
  .refusals li {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .refusals li {
    border-color: var(--color-warning);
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
  .provider {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .summary,
  .diff,
  .rollback,
  .audit {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .diff {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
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
