<script lang="ts">
  import { page } from '$app/state';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import SeeStorageScreen from '$lib/screens/storage/SeeStorageScreen.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('storage.overview', () => ({
    systemId: page.url.searchParams.get('system'),
  }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<SeeStorageScreen view={data} />{/snippet}
</ScreenFrame>
