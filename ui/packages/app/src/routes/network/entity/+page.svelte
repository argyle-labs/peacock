<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { EntityRoutes, RouteInput } from '$lib/proposed/network';
  import EntityRoutesScreen from '$lib/screens/network/EntityRoutesScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<EntityRoutes | null>(null);
  let error = $state<string | null>(null);

  const entityId = $derived(page.url.searchParams.get('id') ?? '');

  async function load(id: string) {
    try {
      view = await call('route.view', { entityId: id });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  const flow = planFlow(() => load(entityId));

  function retry() {
    void load(entityId);
  }

  function onRepair() {
    void flow.preview(() => call('route.repair', { entityId }));
  }

  function onPreview(routes: RouteInput[]) {
    void flow.preview(() => call('route.plan', { entityId, routes }));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load(entityId);
  });
</script>

{#if view}
  <EntityRoutesScreen
    {view}
    busy={flow.busy}
    editError={flow.previewError}
    {onRepair}
    {onPreview}
  />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}

<PlanView
  plan={flow.plan}
  busy={flow.busy}
  error={flow.error}
  result={flow.result}
  {onConfirm}
  onClose={flow.close}
/>
