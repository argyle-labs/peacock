<script lang="ts">
  import { Button, Modal } from '@peacock/ui-kit';
  import type { ActionFlow } from '$lib/stores/actionFlow.svelte';
  import { plain } from '$lib/stores/privacy.svelte';
  import PlanView from './PlanView.svelte';

  let { flow }: { flow: ActionFlow } = $props();
</script>

<Modal
  open={flow.steps !== null}
  title={flow.steps ? plain(flow.steps.action.label) : ''}
  onclose={flow.close}
>
  {#if flow.steps}
    <p>{flow.steps.reason}</p>
    <ol class="steps">
      {#each flow.steps.steps as step (step.title)}
        <li>
          <strong>{step.title}</strong>
          <span>{step.detail}</span>
          {#if step.command}<code>{step.command}</code>{/if}
        </li>
      {/each}
    </ol>
    <div class="buttons">
      <Button variant="ghost" onclick={flow.close}>Close</Button>
    </div>
  {/if}
</Modal>

<PlanView {flow} />

<style>
  .steps {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .steps li {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
