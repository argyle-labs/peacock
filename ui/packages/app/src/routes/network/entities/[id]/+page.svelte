<script lang="ts">
  import { page } from '$app/state';
  import EntityRoutesScreen from '$lib/screens/network/EntityRoutesScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const entityId = $derived(page.params.id ?? '');
  const view = useView('route.view', () => ({ entityId }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<EntityRoutesScreen view={data} />{/snippet}
</ScreenFrame>
