<script lang="ts">
  import { Spinner } from '@peacock/ui-kit';
  import PageError from './PageError.svelte';

  let { error, onRetry }: { error: string | null; onRetry: () => void } = $props();
</script>

{#if error}
  <PageError message={error} {onRetry} />
{:else}
  <div class="state"><Spinner /></div>
{/if}

<style>
  .state {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-6) 0;
    color: var(--color-text-muted);
  }
</style>
