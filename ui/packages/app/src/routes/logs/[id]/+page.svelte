<script lang="ts">
  import { page } from '$app/state';
  import LogsScreen from '$lib/screens/logs/LogsScreen.svelte';
  import AdminArea from '$lib/screens/shared/AdminArea.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';
  import '$lib/screens/shared/screen.css';

  const subjectId = $derived(page.params.id ?? '');
  const view = useView('log.view', () => ({ subjectId }));
  const flow = provideActionFlow(actionFlow(view.reload));
</script>

<div class="sn-screen">
  <AdminArea>
    <ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
      {#snippet children(data)}<LogsScreen view={data} />{/snippet}
    </ScreenFrame>
  </AdminArea>
</div>
