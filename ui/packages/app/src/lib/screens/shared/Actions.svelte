<script lang="ts">
  import { Button } from '@peacock/ui-kit';
  import type { AllowedAction } from '$lib/proposed/plan';
  import { hrefOf } from '$lib/proposed/targets';
  import { useActionFlow } from '$lib/stores/actionFlow.svelte';
  import { plain } from '$lib/stores/privacy.svelte';
  import Txt from './Txt.svelte';

  let {
    actions,
    size = 'sm',
    showReasons = true,
  }: { actions: AllowedAction[]; size?: 'xs' | 'sm' | 'md'; showReasons?: boolean } = $props();

  const flow = useActionFlow();
  const variants = { primary: 'primary', secondary: 'secondary', destructive: 'danger' } as const;
  const unavailable = $derived(actions.filter(action => !action.available && action.reason));
</script>

{#if actions.length}
  <div class="actions">
    {#each actions as action (action.id)}
      {#if action.opens.kind === 'link'}
        <a class="link" href={hrefOf(action.opens.target)} aria-label={plain(action.ariaLabel)}
          ><Txt value={action.label} /></a
        >
      {:else}
        <Button
          {size}
          variant={variants[action.intent]}
          disabled={!action.available || flow.busy}
          ariaLabel={plain(action.ariaLabel)}
          onclick={() => {
            flow.run(action);
          }}><Txt value={action.label} /></Button
        >
      {/if}
    {/each}
  </div>
  {#if showReasons}
    {#each unavailable as action (action.id)}
      {#if action.reason}
        <p class="reason"><Txt value={action.label} />: <Txt value={action.reason} /></p>
      {/if}
    {/each}
  {/if}
{/if}

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .link {
    align-self: center;
    color: var(--color-accent);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    text-decoration: none;
  }
  .reason {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
</style>
