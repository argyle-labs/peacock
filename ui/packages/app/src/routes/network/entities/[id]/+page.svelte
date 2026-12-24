<script lang="ts">
  import { page } from '$app/state';
  import { call } from '$lib/proposed/client';
  import type { RouteInput } from '$lib/proposed/network';
  import EntityRoutesScreen from '$lib/screens/network/EntityRoutesScreen.svelte';
  import RouteEditor from '$lib/screens/network/RouteEditor.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const entityId = $derived(page.params.id ?? '');
  const view = useView('route.view', () => ({ entityId }));
  const flow = provideActionFlow(actionFlow(view.reload));

  function onPreview(routes: RouteInput[]) {
    void flow.preview(() => call('route.plan', { entityId, routes }));
  }
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    <EntityRoutesScreen view={data} />
    {#if flow.editor?.editor === 'routes'}
      <RouteEditor
        view={data}
        problem={flow.previewError}
        busy={flow.busy}
        {onPreview}
        onCancel={flow.closeEditor}
      />
    {/if}
  {/snippet}
</ScreenFrame>
