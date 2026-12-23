<script lang="ts">
  import { call, messageOf } from '$lib/proposed/client';
  import type { RouteIndex } from '$lib/proposed/network';
  import { entityHref, hrefOf } from '$lib/proposed/targets';
  import RoutesScreen from '$lib/screens/network/RoutesScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';

  let view = $state<RouteIndex | null>(null);
  let error = $state<string | null>(null);

  async function load() {
    try {
      view = await call('route.index', {});
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  function retry() {
    void load();
  }

  $effect(() => {
    void load();
  });
</script>

{#if view}
  <RoutesScreen {view} {hrefOf} {entityHref} />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}
