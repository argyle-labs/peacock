<script lang="ts">
  import { Button, Spinner } from '@peacock/ui-kit';

  let { error, onRetry }: { error: string | null; onRetry: () => void } = $props();
</script>

{#if error}
  <div class="state" role="alert">
    <span>{error}</span>
    <Button size="sm" onclick={onRetry}>Retry</Button>
  </div>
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
