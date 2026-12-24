<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { ServiceDraft, ServiceSpec } from '$lib/proposed/service';
  import ServiceEditor from '$lib/screens/services/ServiceEditor.svelte';
  import ServiceScreen from '$lib/screens/services/ServiceScreen.svelte';
  import PageError from '$lib/screens/shared/PageError.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const serviceId = $derived(page.params.id ?? '');
  const view = useView('service.view', () => ({ serviceId }));
  const flow = provideActionFlow(actionFlow(view.reload));

  let draft = $state<ServiceDraft | null>(null);
  let draftError = $state<string | null>(null);
  let opened: object | null = null;

  $effect(() => {
    const open = flow.editor;
    if (open === opened) return;
    opened = open;
    draft = null;
    draftError = null;
    if (open?.editor !== 'service') return;
    call('service.draft', { serviceId: open.subject, appId: null }).then(
      out => {
        if (flow.editor === open) draft = out;
      },
      (e: unknown) => {
        draftError = messageOf(e);
      },
    );
  });

  function onPreview(spec: ServiceSpec) {
    void flow.preview(() => call('service.plan', { spec }));
  }
</script>

<PageError message={draftError} />
<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    {#if draft}
      <ServiceEditor
        {draft}
        problem={flow.previewError}
        busy={flow.busy}
        creating={false}
        onApp={() => undefined}
        {onPreview}
        onCancel={flow.closeEditor}
      />
    {/if}
    <ServiceScreen view={data} />
  {/snippet}
</ScreenFrame>
