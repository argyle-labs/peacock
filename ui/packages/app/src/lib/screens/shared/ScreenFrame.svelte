<script lang="ts" generics="T extends object">
  import type { Snippet } from 'svelte';
  import type { ActionFlow } from '$lib/stores/actionFlow.svelte';
  import ActionHost from './ActionHost.svelte';
  import LoadState from './LoadState.svelte';
  import PageError from './PageError.svelte';

  let {
    data,
    error,
    flow,
    reload,
    children,
  }: {
    data: T | null;
    error: string | null;
    flow: ActionFlow;
    reload: () => void;
    children: Snippet<[T]>;
  } = $props();

  const actionError = $derived(
    flow.form || flow.editor || !flow.previewError ? null : flow.previewError.message,
  );
</script>

{#if data !== null}
  <PageError message={error} onRetry={reload} />
  <PageError message={actionError} />
  {@render children(data)}
{:else}
  <LoadState {error} onRetry={reload} />
{/if}

<ActionHost {flow} />
