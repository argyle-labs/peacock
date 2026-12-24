<script lang="ts">
  import { Modal } from '@peacock/ui-kit';
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { SeamPage, TopologyView } from '$lib/proposed/page';
  import type { Uuid } from '$lib/proposed/plan';
  import { hrefOf } from '$lib/proposed/targets';
  import Blocks from '$lib/screens/seam/Blocks.svelte';
  import Actions from '$lib/screens/shared/Actions.svelte';
  import PageError from '$lib/screens/shared/PageError.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import '$lib/screens/shared/screen.css';
  import TopologyScreen from '$lib/screens/topology/TopologyScreen.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { plain } from '$lib/stores/privacy.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const filterId = $derived(page.url.searchParams.get('filter'));
  const view = useView('topology.view', () => ({ filterId }));
  const flow = provideActionFlow(actionFlow(view.reload));

  let detail = $state<SeamPage | null>(null);
  let detailError = $state<string | null>(null);

  function open(nodeId: Uuid) {
    detailError = null;
    call('topology.node', { nodeId }).then(
      out => {
        detail = out;
      },
      (e: unknown) => {
        detailError = messageOf(e);
      },
    );
  }

  let shownFilter: string | null = null;

  $effect(() => {
    if (filterId === shownFilter) return;
    shownFilter = filterId;
    detail = null;
  });
</script>

<div class="sn-screen">
  <PageError message={detailError} />
  <ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
    {#snippet children(data: TopologyView)}
      <TopologyScreen
        view={data}
        filterHref={(id: Uuid | null) => hrefOf({ kind: 'topology', id })}
        onopen={open}
      />
    {/snippet}
  </ScreenFrame>
  <Modal
    open={detail !== null}
    title={detail ? plain(detail.title) : ''}
    onclose={() => (detail = null)}
  >
    {#if detail}
      <div class="detail">
        {#if detail.subtitle}<p class="sn-muted">{plain(detail.subtitle)}</p>{/if}
        <Blocks blocks={detail.blocks} />
        <Actions actions={detail.actions} />
      </div>
    {/if}
  </Modal>
</div>

<style>
  .detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
</style>
