<script lang="ts">
  import { Button } from '@peacock/ui-kit';

  let { message, onRetry = null }: { message: string | null; onRetry?: (() => void) | null } =
    $props();
</script>

{#if message}
  <div class="page-error" role="alert">
    <span>{message}</span>
    {#if onRetry}<Button size="sm" onclick={onRetry}>Retry</Button>{/if}
  </div>
{/if}

<style>
  .page-error {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-error);
    border-radius: var(--radius-md);
    color: var(--color-error);
    font-size: var(--text-sm);
  }
</style>
