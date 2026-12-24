<script lang="ts">
  import { onMount } from 'svelte';
  import { Card } from '@peacock/ui-kit';
  import type { Draft, DraftKind } from '$lib/proposed/plan';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { plain } from '$lib/stores/privacy.svelte';
  import DraftEditor from './DraftEditor.svelte';
  import ScreenFrame from './ScreenFrame.svelte';
  import './screen.css';

  let { draft, onclose }: { draft: DraftKind; onclose: () => void } = $props();

  const flow = provideActionFlow(actionFlow(() => Promise.resolve()));
  let opened = $state(false);

  const open = () => {
    flow.openDraft({ draft, subjectId: null, step: null }, true);
  };

  onMount(open);

  let applied = $state(false);

  $effect(() => {
    if (flow.result) applied = true;
    if (flow.draft) opened = true;
    else if (opened && !flow.plan && !flow.result && !flow.busy) {
      opened = false;
      if (applied) {
        applied = false;
        open();
      } else onclose();
    }
  });
</script>

<div class="sn-screen">
  <ScreenFrame
    data={flow.draft}
    error={flow.draft || !flow.previewError
      ? null
      : { message: flow.previewError.message, forbidden: flow.previewError.code === 'forbidden' }}
    {flow}
    reload={open}
  >
    {#snippet children(data: Draft)}
      <h1 class="title">{plain(data.title)}</h1>
      <Card><DraftEditor draft={data} /></Card>
    {/snippet}
  </ScreenFrame>
</div>

<style>
  .title {
    margin: 0;
    font-size: var(--text-xl);
  }
</style>
