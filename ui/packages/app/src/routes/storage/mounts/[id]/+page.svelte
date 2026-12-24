<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { Uuid } from '$lib/proposed/plan';
  import type { MountSource, SourceProbe } from '$lib/proposed/storage';
  import PageError from '$lib/screens/shared/PageError.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import MountDetailScreen from '$lib/screens/storage/MountDetailScreen.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const mountId = $derived(page.params.id ?? '');
  const view = useView('storage.mount.view', () => ({ mountId }));
  const flow = provideActionFlow(actionFlow(view.reload));

  let probes = $state<Record<Uuid, SourceProbe>>({});
  let probeError = $state<string | null>(null);

  async function probe(source: MountSource) {
    probeError = null;
    try {
      const result = await call('storage.mount.probe', { mountId, sourceId: source.id });
      probes = { ...probes, [source.id]: result };
    } catch (e) {
      probeError = messageOf(e);
    }
  }

  function onRank(order: Uuid[]) {
    void flow.preview(() => call('storage.mount.rank', { mountId, order }));
  }
</script>

<PageError message={probeError} />
<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    <MountDetailScreen
      view={data}
      {probes}
      {onRank}
      onProbe={(source: MountSource) => void probe(source)}
    />
  {/snippet}
</ScreenFrame>
