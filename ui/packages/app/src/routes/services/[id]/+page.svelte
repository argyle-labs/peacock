<script lang="ts">
  import { page } from '$app/state';
  import ServiceScreen from '$lib/screens/services/ServiceScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const serviceId = $derived(page.params.id ?? '');
  const view = useView('service.view', () => ({ serviceId }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<ServiceScreen view={data} />{/snippet}
</ScreenFrame>
