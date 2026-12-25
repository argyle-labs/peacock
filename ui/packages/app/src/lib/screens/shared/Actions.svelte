<script lang="ts">
  import { Button } from '@peacock/ui-kit';
  import { call, messageOf } from '$lib/proposed/client';
  import type { AllowedAction, Uuid } from '$lib/proposed/plan';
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
  let revealed: Record<string, string> = $state({});

  async function reveal(action: AllowedAction, account: Uuid) {
    if (revealed[action.id] !== undefined) {
      revealed = Object.fromEntries(Object.entries(revealed).filter(([id]) => id !== action.id));
      return;
    }
    let shown: string;
    try {
      shown = (await call('account.credential.reveal', { accountId: account })).value;
    } catch (e) {
      shown = messageOf(e);
    }
    revealed = { ...revealed, [action.id]: shown };
  }
</script>

{#if actions.length}
  <div class="actions">
    {#each actions as action (action.id)}
      {#if action.opens.kind === 'link'}
        <a class="link" href={hrefOf(action.opens.target)} aria-label={plain(action.ariaLabel)}
          ><Txt value={action.label} /></a
        >
      {:else if action.opens.kind === 'reveal'}
        {@const account = action.opens.account}
        <Button
          {size}
          variant={variants[action.intent]}
          disabled={!action.available}
          ariaLabel={plain(action.ariaLabel)}
          onclick={() => {
            void reveal(action, account);
          }}><Txt value={action.label} /></Button
        >
        {#if revealed[action.id] !== undefined}
          <code class="revealed">{revealed[action.id]}</code>
        {/if}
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
  .revealed {
    align-self: center;
    font-size: var(--text-sm);
    user-select: all;
  }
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
