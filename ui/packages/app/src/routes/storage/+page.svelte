<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { StorageOverview } from '$lib/proposed/storage';
  import { hrefOf, scopedHref } from '$lib/proposed/targets';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import StorageOverviewScreen from '$lib/screens/storage/StorageOverviewScreen.svelte';

  let view = $state<StorageOverview | null>(null);
  let error = $state<string | null>(null);

  const system = $derived(page.url.searchParams.get('system'));

  async function load(scope: string | null) {
    try {
      view = await call('storage.overview', { system: scope });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  function retry() {
    void load(system);
  }

  function scopeHref(id: string | null): string {
    return scopedHref('/storage', id);
  }

  $effect(() => {
    void load(system);
  });
</script>

{#if view}
  <StorageOverviewScreen {view} {hrefOf} {scopeHref} />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}
