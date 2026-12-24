<script lang="ts">
  import { page } from '$app/state';
  import ManageRouterScreen from '$lib/screens/network/ManageRouterScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('network.router.view', () => ({
    routerId: page.url.searchParams.get('router'),
  }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<ManageRouterScreen view={data} />{/snippet}
</ScreenFrame>
