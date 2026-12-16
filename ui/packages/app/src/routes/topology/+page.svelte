<script lang="ts">
  import { scale } from 'svelte/transition';
  import { Button, Card, SegmentedControl, ToggleSwitch } from '@peacock/ui-kit';
  import Inspector from '$lib/design/Inspector.svelte';
  import TopologyGraph from '$lib/design/TopologyGraph.svelte';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import TreeNode from '$lib/design/TreeNode.svelte';
  import { design, systemById } from '$lib/design/source.svelte';
  import { childrenOf } from '$lib/design/tree';
  import type { System } from '$lib/design/types';

  let zoomId = $state<string | null>(null);
  let expandAll = $state(false);
  let view = $state<'tree' | 'graph'>('tree');
  let expectedDown = $state(true);
  let selected = $state<string | null>(null);
  const VIEWS: { label: string; value: 'tree' | 'graph' }[] = [
    { label: 'Tree', value: 'tree' },
    { label: 'Graph', value: 'graph' },
  ];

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

<PageHeader title="Topology" sub="Every system orca reports, under the cluster or host it runs on.">
  {#snippet actions()}
    <SegmentedControl
      items={VIEWS}
      value={view}
      ariaLabel="View"
      onchange={(v: 'tree' | 'graph') => {
        view = v;
        selected = null;
      }}
    />
    <span class="toggle"
      ><ToggleSwitch
        checked={expectedDown}
        ariaLabel="Show expected-down"
        onchange={() => (expectedDown = !expectedDown)}
      /> Expected-down</span
    >
    {#if view === 'tree'}
      <Button size="sm" onclick={() => (expandAll = !expandAll)}
        >{expandAll ? 'Collapse all' : 'Expand all'}</Button
      >
    {/if}
  {/snippet}
</PageHeader>

<nav class="zoom-path" aria-label="Zoom">
  <button type="button" class:here={zoomId === null} onclick={() => (zoomId = null)}>Network</button
  >
  {#each path as step (step.id)}
    <span>/</span>
    <button type="button" class:here={zoomId === step.id} onclick={() => (zoomId = step.id)}
      >{step.name}</button
    >
  {/each}
</nav>

{#if view === 'graph'}
  <div class="graph" class:with-panel={selected !== null}>
    <Card>
      {#key zoomId}
        <div in:scale={{ start: 0.92, duration: 220 }}>
          <TopologyGraph
            rootId={zoomId}
            showExpectedDown={expectedDown}
            {selected}
            onselect={(id: string) => (selected = id)}
          />
        </div>
      {/key}
    </Card>
    {#if selected}<Inspector id={selected} onclose={() => (selected = null)} />{/if}
  </div>
{:else}
  <Card>
    {#key zoomId}
      <ul class="tree" in:scale={{ start: 0.92, duration: 220 }}>
        {#each roots.filter(n => expectedDown || n.item.status !== 'Idle') as node (node.item.id)}
          {#key expandAll}
            <TreeNode
              {node}
              open={zoomId !== null || expandAll}
              cascade={expandAll}
              onzoom={(id: string) => (zoomId = id)}
            />
          {/key}
        {:else}
          <Empty text="No systems reported yet." />
        {/each}
      </ul>
    {/key}
  </Card>
{/if}

<style>
  .toggle {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  .graph {
    display: grid;
    gap: var(--space-4);
    align-items: start;
  }
  .graph.with-panel {
    grid-template-columns: minmax(0, 1fr) 320px;
  }
  @media (max-width: 1023px) {
    .graph.with-panel {
      grid-template-columns: minmax(0, 1fr);
    }
  }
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
