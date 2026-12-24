<script lang="ts">
  import { Badge, Button, Modal, type Tone } from '@peacock/ui-kit';
  import type { ChangeKind, Plan, PlanChange, PlanRisk } from '$lib/proposed/plan';
  import type { ActionFlow } from '$lib/stores/actionFlow.svelte';
  import { hrefOf } from '$lib/proposed/targets';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import Addr from './Addr.svelte';
  import Txt from './Txt.svelte';

  let { flow }: { flow: ActionFlow } = $props();

  let typed = $state('');
  let now = $state(Date.now());

  $effect(() => {
    if (flow.plan) typed = '';
  });

  $effect(() => {
    if (!flow.plan) return;
    now = Date.now();
    const timer = setInterval(() => {
      now = Date.now();
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  });

  const risks: Record<PlanRisk, Tone> = {
    low: 'success',
    medium: 'info',
    high: 'warning',
    destructive: 'error',
  };
  const changes: Record<ChangeKind, Tone> = {
    add: 'success',
    change: 'info',
    remove: 'error',
    keep: 'neutral',
  };

  const expired = $derived(flow.plan !== null && now >= flow.plan.expiresAt);
  const stale = $derived(expired || flow.applyError?.code === 'plan_expired');
  const minutesLeft = $derived(
    flow.plan ? Math.max(1, Math.ceil((flow.plan.expiresAt - now) / 60_000)) : 0,
  );

  function groups(plan: Plan): { group: string; changes: PlanChange[] }[] {
    const out: { group: string; changes: PlanChange[] }[] = [];
    for (const change of plan.changes) {
      const last = out.at(-1);
      if (last?.group === change.group) last.changes.push(change);
      else out.push({ group: change.group, changes: [change] });
    }
    return out;
  }

  function closePlan() {
    if (flow.plan || flow.result) flow.close();
  }

  function confirm(e: SubmitEvent) {
    e.preventDefault();
    const plan = flow.plan;
    if (!plan || stale) return;
    flow.confirm(plan.confirmation.kind === 'typed' ? typed : null);
  }
</script>

<Modal
  open={flow.plan !== null || flow.result !== null}
  title={flow.plan ? plain(flow.plan.title) : 'Applied'}
  onclose={closePlan}
>
  {#if flow.result}
    <div class="done">
      <p class="result" role="status"><Txt value={flow.result.result} /></p>
      <p class="audit">Audit record {flow.result.auditId}</p>
      {#if flow.result.created}
        <a class="open" href={hrefOf(flow.result.created.target)} onclick={flow.close}
          >Open {nameOf(flow.result.created.ref)}</a
        >
      {/if}
      <div class="buttons"><Button variant="primary" onclick={flow.close}>Done</Button></div>
    </div>
  {:else if flow.plan}
    {@const plan = flow.plan}
    <form class="plan" onsubmit={confirm} aria-label="Plan">
      <div class="meta">
        <Badge tone={risks[plan.risk]}>{plan.riskLabel}</Badge>
        <span>Needs {plan.role}</span>
        <span>{stale ? 'Expired' : `Expires in ${String(minutesLeft)} min`}</span>
      </div>
      <p class="summary"><Txt value={plan.summary} /></p>
      {#each groups(plan) as group (group.group)}
        <h3>{group.group}</h3>
        <ol class="steps">
          {#each group.changes as step (step.id)}
            <li>
              <div class="step-head">
                <Badge tone={changes[step.action]}>{step.action}</Badge>
                <span class="target"><Txt value={step.subject} /></span>
                <span class="provider">{step.provider}</span>
              </div>
              <p class="summary"><Txt value={step.summary} /></p>
              {#if step.before !== null || step.after !== null}
                <dl class="diff">
                  {#if step.before}<dt>Before</dt>
                    <dd><Txt value={step.before} /></dd>{/if}
                  {#if step.after}<dt>After</dt>
                    <dd><Txt value={step.after} /></dd>{/if}
                </dl>
              {/if}
            </li>
          {/each}
        </ol>
      {/each}
      {#if plan.refusals.length}
        <h3>Refused</h3>
        <ul class="refusals">
          {#each plan.refusals as refusal (refusal.id)}
            <li>
              <span class="target"><Txt value={refusal.subject} /></span>
              <span><Txt value={refusal.reason} /></span>
            </li>
          {/each}
        </ul>
      {/if}
      {#if plan.rollback}<p class="rollback"><Txt value={plan.rollback} /></p>{/if}
      {#if plan.permanent}<p class="rollback permanent"><Txt value={plan.permanent} /></p>{/if}
      {#if plan.confirmation.kind === 'typed' && !plan.refusals.length}
        <label class="typed">
          <span
            ><Txt value={plan.confirmation.prompt} />
            <Addr value={plan.confirmation.phrase} /></span
          >
          <input
            bind:value={typed}
            autocomplete="off"
            spellcheck="false"
            aria-invalid={flow.applyError?.field === 'confirmation' ? 'true' : undefined}
          />
        </label>
      {/if}
      {#if stale}
        <p class="error" role="alert">
          {flow.applyError?.code === 'plan_expired'
            ? flow.applyError.message
            : 'This plan expired before it was confirmed.'}
        </p>
      {:else if flow.applyError}
        <p class="error" role="alert">{flow.applyError.message}</p>
      {/if}
      <div class="buttons">
        <Button variant="ghost" onclick={flow.close}
          >{plan.refusals.length ? 'Close' : 'Cancel'}</Button
        >
        {#if stale}
          <Button variant="primary" disabled={flow.busy} onclick={flow.again}>Preview again</Button>
        {:else if !plan.refusals.length}
          <Button
            type="submit"
            variant={plan.risk === 'destructive' || plan.risk === 'high' ? 'danger' : 'primary'}
            disabled={flow.busy || (plan.confirmation.kind === 'typed' && typed === '')}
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
    flex-wrap: wrap;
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
  .rollback,
  .audit {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .permanent {
    color: var(--color-error);
  }
  .diff {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0 var(--space-2);
    margin: 0;
    font-size: var(--text-sm);
  }
  .diff dt {
    color: var(--color-text-dim);
  }
  .diff dd {
    margin: 0;
  }
  .open {
    color: var(--color-accent);
    font-weight: var(--weight-medium);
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
