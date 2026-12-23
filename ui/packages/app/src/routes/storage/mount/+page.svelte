<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { ContextKind, MountDetail, MountSource, SourceProbe } from '$lib/proposed/storage';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import MountDetailScreen from '$lib/screens/storage/MountDetailScreen.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<MountDetail | null>(null);
  let error = $state<string | null>(null);
  let probes = $state<Record<string, SourceProbe>>({});

  const mountId = $derived(page.url.searchParams.get('id') ?? '');

  async function load(id: string) {
    try {
      view = await call('storage.mount.view', { mountId: id });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  async function probe(sourceId: string) {
    try {
      const result = await call('storage.mount.probe', { mountId, sourceId });
      probes = { ...probes, [sourceId]: result };
    } catch (e) {
      error = messageOf(e);
    }
  }

  const flow = planFlow(() => load(mountId));

  function retry() {
    void load(mountId);
  }

  function onRank(order: string[]) {
    void flow.preview(() => call('storage.mount.rank', { mountId, order }));
  }

  function onProbe(source: MountSource) {
    void probe(source.id);
  }

  function onFailover(source: MountSource) {
    void flow.preview(() => call('storage.mount.failover', { mountId, sourceId: source.id }));
  }

  function onContext(kind: ContextKind, name: string, path: string) {
    void flow.preview(() => call('storage.mount.context.plan', { mountId, kind, name, path }));
  }

  function onRepair() {
    void flow.preview(() => call('storage.mount.repair', { mountId }));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load(mountId);
  });
</script>

{#if view}
  <MountDetailScreen
    {view}
    {probes}
    busy={flow.busy}
    contextError={flow.previewError}
    {onRank}
    {onProbe}
    {onFailover}
    {onContext}
    {onRepair}
  />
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
