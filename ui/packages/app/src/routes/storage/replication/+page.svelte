<script lang="ts">
  import { page } from '$app/state';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import ReplicateSharesScreen from '$lib/screens/storage/ReplicateSharesScreen.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('storage.replication.overview', () => ({
    scopeId: page.url.searchParams.get('system'),
  }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<ReplicateSharesScreen view={data} />{/snippet}
</ScreenFrame>
