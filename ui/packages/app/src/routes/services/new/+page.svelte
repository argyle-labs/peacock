<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { call } from '$lib/proposed/client';
  import type { Uuid } from '$lib/proposed/plan';
  import type { ServiceSpec } from '$lib/proposed/service';
  import ServiceEditor from '$lib/screens/services/ServiceEditor.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  let appId = $state<Uuid | null>(null);
  const view = useView('service.draft', () => ({ serviceId: null, appId }));
  const flow = provideActionFlow(actionFlow(view.reload));

  function onPreview(spec: ServiceSpec) {
    void flow.preview(() => call('service.plan', { spec }));
  }
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    <ServiceEditor
      draft={data}
      problem={flow.previewError}
      busy={flow.busy}
      creating={true}
      onApp={(id: Uuid) => (appId = id)}
      {onPreview}
      onCancel={() => void goto(resolve('/services'))}
    />
  {/snippet}
</ScreenFrame>
