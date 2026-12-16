<script lang="ts">
  import { Button, Card, Spinner } from '@peacock/ui-kit';
  import { actions } from './source.svelte';
  import Rows from './Rows.svelte';
  import type { Update } from './types';

  let { ownerId, updates }: { ownerId: string; updates: Update[] } = $props();
  const pending = $derived(updates.filter(u => u.state !== 'done').length);
</script>

<Card title="Updates" count={pending}>
  {#if updates.length === 0}
    <p class="dim">Up to date.</p>
  {:else}
    <Rows>
      {#each updates as u (u.id)}
        <li>
          <span class="grow">{u.name} <span class="dim">{u.from} → {u.to}</span></span>
          {#if u.state === 'available'}
            <Button size="sm" variant="primary" onclick={() => { actions().applyUpdate(ownerId, u.id); }}
              >Update</Button
            >
          {:else if u.state === 'updating'}
            <span class="dim"><Spinner size={12} /> Updating…</span>
          {:else}
            <span class="dim">Updated ✓</span>
          {/if}
        </li>
      {/each}
    </Rows>
  {/if}
</Card>

<style>
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
