<script lang="ts">
  import { scale } from 'svelte/transition';
  import { Button, Card } from '@peacock/ui-kit';
  import AdminOnly from '$lib/design/AdminOnly.svelte';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import TreeNode from '$lib/design/TreeNode.svelte';
  import { design, systemById } from '$lib/design/source.svelte';
  import { childrenOf } from '$lib/design/tree';
  import type { System } from '$lib/design/types';

  let zoomId = $state<string | null>(null);
  let expandAll = $state(false);

  const data = $derived(design());
  const roots = $derived(
    zoomId === null
      ? childrenOf(data.systems, data.services, null)
      : childrenOf(data.systems, data.services, zoomId),
  );
  const path = $derived.by(() => {
    const out: System[] = [];
    let at = zoomId === null ? undefined : systemById(zoomId);
    while (at) {
      out.unshift(at);
      at = at.parent === null ? undefined : systemById(at.parent);
    }
    return out;
  });
</script>

<svelte:head><title>Topology · orca</title></svelte:head>

<AdminOnly>
  <PageHeader title="Topology" sub="Everything on the network, from the gateway down.">
    {#snippet actions()}
      <Button size="sm" onclick={() => (expandAll = !expandAll)}
        >{expandAll ? 'Collapse all' : 'Expand all'}</Button
      >
    {/snippet}
  </PageHeader>

  <nav class="zoom-path" aria-label="Zoom">
    <button type="button" class:here={zoomId === null} onclick={() => (zoomId = null)}>Network</button>
    {#each path as step (step.id)}
      <span>/</span>
      <button type="button" class:here={zoomId === step.id} onclick={() => (zoomId = step.id)}
        >{step.name}</button
      >
    {/each}
  </nav>

  <Card>
    {#key zoomId}
      <ul class="tree" in:scale={{ start: 0.92, duration: 220 }}>
        {#each roots as node (node.item.id)}
          {#key expandAll}
            <TreeNode {node} open={zoomId !== null || expandAll} cascade={expandAll} onzoom={(id: string) => (zoomId = id)} />
          {/key}
        {:else}
          <Empty text="No systems reported yet." />
        {/each}
      </ul>
    {/key}
  </Card>
</AdminOnly>

<style>
  .tree {
    margin: 0;
    padding: 0;
    transform-origin: top left;
  }
  .zoom-path {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  .zoom-path button {
    border: 0;
    background: none;
    padding: 0;
    color: var(--color-accent);
    font: inherit;
    cursor: pointer;
  }
  .zoom-path button.here {
    color: var(--color-text);
    font-weight: var(--weight-semibold);
  }
</style>
