<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { DiskActionKind, DiskList, DiskView } from '$lib/proposed/storage';
  import { scopedHref } from '$lib/proposed/targets';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import DisksScreen from '$lib/screens/storage/DisksScreen.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<DiskList | null>(null);
  let error = $state<string | null>(null);

  const system = $derived(page.url.searchParams.get('system'));

  async function load(scope: string | null) {
    try {
      view = await call('storage.disk.list', { system: scope });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  const flow = planFlow(() => load(system));

  function retry() {
    void load(system);
  }

  function scopeHref(id: string | null): string {
    return scopedHref('/storage/disks', id);
  }

  function onAction(disk: DiskView, action: DiskActionKind) {
    void flow.preview(() => call('storage.disk.plan', { diskId: disk.id, action }));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load(system);
  });
</script>

{#if view}
  <DisksScreen {view} {scopeHref} {onAction} />
  {#if flow.previewError}<p class="sn-error" role="alert">{flow.previewError}</p>{/if}
{:else}
  <LoadState {error} onRetry={retry} />
{/if}

<PlanView
  plan={flow.plan}
  busy={flow.busy}
  error={flow.error}
  result={flow.result}
  {onConfirm}
  onClose={flow.close}
/>
