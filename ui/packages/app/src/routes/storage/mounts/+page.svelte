<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { MountList } from '$lib/proposed/storage';
  import { mountHref, scopedHref } from '$lib/proposed/targets';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import MountsScreen from '$lib/screens/storage/MountsScreen.svelte';

  let view = $state<MountList | null>(null);
  let error = $state<string | null>(null);

  const system = $derived(page.url.searchParams.get('system'));

  async function load(scope: string | null) {
    try {
      view = await call('storage.mount.summary', { system: scope });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  function retry() {
    void load(system);
  }

  function scopeHref(id: string | null): string {
    return scopedHref('/storage/mounts', id);
  }

  $effect(() => {
    void load(system);
  });
</script>

{#if view}
  <MountsScreen {view} {scopeHref} {mountHref} />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}
