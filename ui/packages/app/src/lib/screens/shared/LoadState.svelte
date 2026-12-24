<script lang="ts">
  import { Spinner } from '@peacock/ui-kit';
  import type { ViewError } from '$lib/stores/view.svelte';
  import PageError from './PageError.svelte';

  let { error, onRetry }: { error: ViewError | null; onRetry: () => void } = $props();
</script>

{#if error?.forbidden}
  <div class="forbidden" role="status"><h1>{error.message}</h1></div>
{:else if error}
  <PageError message={error.message} {onRetry} />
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
  .forbidden {
    padding: var(--space-6) 0;
  }
  h1 {
    margin: 0;
    font-size: var(--text-xl);
  }
</style>
