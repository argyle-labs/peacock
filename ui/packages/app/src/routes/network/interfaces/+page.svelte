<script lang="ts">
  import { page } from '$app/state';
  import SeeInterfacesScreen from '$lib/screens/network/SeeInterfacesScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('network.interface.list', () => ({
    systemId: page.url.searchParams.get('system'),
  }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<SeeInterfacesScreen view={data} />{/snippet}
</ScreenFrame>
