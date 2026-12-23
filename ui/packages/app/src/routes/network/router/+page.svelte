<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { call, messageOf } from '$lib/proposed/client';
  import type { RouterView } from '$lib/proposed/network';
  import { entityHref, hrefOf } from '$lib/proposed/targets';
  import RouterScreen from '$lib/screens/network/RouterScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';

  let view = $state<RouterView | null>(null);
  let error = $state<string | null>(null);

  const router = $derived(page.url.searchParams.get('router'));

  async function load(id: string | null) {
    try {
      view = await call('network.router.view', { router: id });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  function retry() {
    void load(router);
  }

  function routerHref(id: string): string {
    return `${resolve('/network/router')}?router=${encodeURIComponent(id)}`;
  }

  $effect(() => {
    void load(router);
  });
</script>

{#if view}
  <RouterScreen {view} {hrefOf} {entityHref} {routerHref} />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}
