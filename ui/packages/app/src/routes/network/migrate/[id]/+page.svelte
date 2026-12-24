<script lang="ts">
  import { page } from '$app/state';
  import MigrationScreen from '$lib/screens/network/MigrationScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const migrationId = $derived(page.params.id ?? '');
  const view = useView('network.migration.view', () => ({ migrationId }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}<MigrationScreen view={data} />{/snippet}
</ScreenFrame>
