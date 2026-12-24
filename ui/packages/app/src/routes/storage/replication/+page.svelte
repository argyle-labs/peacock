<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { ReplicationEditor as Editor, ReplicationSpec } from '$lib/proposed/storage';
  import PageError from '$lib/screens/shared/PageError.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import ReplicateSharesScreen from '$lib/screens/storage/ReplicateSharesScreen.svelte';
  import ReplicationEditor from '$lib/screens/storage/ReplicationEditor.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('storage.replication.summary', () => ({
    systemId: page.url.searchParams.get('system'),
  }));
  const flow = provideActionFlow(actionFlow(view.reload));

  let editor = $state<Editor | null>(null);
  let editorError = $state<string | null>(null);
  let opened: object | null = null;

  $effect(() => {
    const open = flow.editor;
    if (open === opened) return;
    opened = open;
    editor = null;
    editorError = null;
    if (open?.editor !== 'replication') return;
    call('storage.replication.editor', { pairId: open.subject }).then(
      out => {
        if (flow.editor === open) editor = out;
      },
      (e: unknown) => {
        editorError = messageOf(e);
      },
    );
  });

  function onPreview(spec: ReplicationSpec) {
    void flow.preview(() => call('storage.replication.plan', { spec }));
  }
</script>

<PageError message={editorError} />
<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    {#if editor}
      <ReplicationEditor
        {editor}
        problem={flow.previewError}
        busy={flow.busy}
        {onPreview}
        onCancel={flow.closeEditor}
      />
    {/if}
    <ReplicateSharesScreen view={data} />
  {/snippet}
</ScreenFrame>
