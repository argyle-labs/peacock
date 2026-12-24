<script lang="ts">
  import type { TopologyNode } from '$lib/proposed/page';
  import type { Uuid } from '$lib/proposed/plan';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import StatusBadge from '../shared/StatusBadge.svelte';
  import Txt from '../shared/Txt.svelte';
  import TopologyTree from './TopologyTree.svelte';

  let { nodes, onopen }: { nodes: TopologyNode[]; onopen: (id: Uuid) => void } = $props();
</script>

<ul class="level">
  {#each nodes as node (node.id)}
    <li class="branch">
      <button
        type="button"
        class="node"
        aria-label={`${nameOf(node.ref)}, ${node.kindLabel}, ${node.status.label}, ${plain(node.summary)}`}
        onclick={() => {
          onopen(node.id);
        }}
      >
        <span class="kind">{node.kindLabel}</span>
        <span class="name">{nameOf(node.ref)}</span>
        <span class="summary"><Txt value={node.summary} /></span>
        <StatusBadge status={node.status} />
      </button>
      {#if node.children.length}
        <TopologyTree nodes={node.children} {onopen} />
      {/if}
    </li>
  {/each}
</ul>

<style>
  .level {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0 0 0 var(--space-5);
    list-style: none;
    position: relative;
  }
  .branch {
    display: flex;
    align-items: flex-start;
    gap: var(--space-5);
    position: relative;
  }
  .branch::before {
    content: '';
    position: absolute;
    left: calc(-1 * var(--space-5));
    top: 1.6em;
    width: var(--space-5);
    border-top: 1.5px solid var(--color-border);
  }
  .branch::after {
    content: '';
    position: absolute;
    left: calc(-1 * var(--space-5));
    top: 0;
    bottom: calc(-1 * var(--space-2));
    border-left: 1.5px solid var(--color-border);
  }
  .branch:first-child::after {
    top: 1.6em;
  }
  .branch:last-child::after {
    bottom: auto;
    height: 1.6em;
  }
  .branch:only-child::after {
    display: none;
  }
  .node {
    display: grid;
    grid-template-columns: auto auto;
    gap: 2px var(--space-2);
    align-items: center;
    min-width: 180px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .node:hover {
    border-color: var(--color-accent);
  }
  .kind {
    grid-column: 1 / -1;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .name {
    font-weight: var(--weight-semibold);
  }
  .summary {
    grid-column: 1 / -1;
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
</style>
