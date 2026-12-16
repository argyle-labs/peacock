<script lang="ts">
  import { slide } from 'svelte/transition';
  import { Icon } from '@peacock/ui-kit';
  import { design } from './source.svelte';
  import { childrenOf, countDescendants, type TreeItem } from './tree';
  import { serviceHref, systemHref } from './links';
  import StatusBadge from './StatusBadge.svelte';
  import UsageBars from './UsageBars.svelte';
  import TreeNode from './TreeNode.svelte';

  interface Props {
    node: TreeItem;
    depth?: number;
    open?: boolean;
    cascade?: boolean;
    onzoom?: ((id: string) => void) | undefined;
  }
  let { node, depth = 0, open = false, cascade = false, onzoom }: Props = $props();

  let expanded = $derived(open);

  const data = $derived(design());
  const kids = $derived(
    node.type === 'system' ? childrenOf(data.systems, data.services, node.item.id) : [],
  );
  const total = $derived(
    node.type === 'system' ? countDescendants(data.systems, data.services, node.item.id) : 0,
  );
  const href = $derived(node.type === 'system' ? systemHref(node.item.id) : serviceHref(node.item.id));
  const sub = $derived(node.type === 'system' ? node.item.os : `${node.item.app} · ${node.item.version}`);
</script>

<li class="node" style:--depth={depth}>
  <div class="row">
    {#if kids.length > 0}
      <button
        type="button"
        class="twisty"
        class:open={expanded}
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.item.name}`}
        onclick={() => (expanded = !expanded)}>›</button
      >
    {:else}
      <span class="twisty-space"></span>
    {/if}
    <Icon name={node.item.icon} size={22} label="" />
    <span class="name">
      <a {href}>{node.item.name}</a>
      <span class="sub">{sub}</span>
    </span>
    {#if total > 0}<span class="count" title="Everything running below">{total}</span>{/if}
    {#if node.item.usage}<UsageBars usage={node.item.usage} />{/if}
    <StatusBadge status={node.item.status} />
    {#if onzoom && node.type === 'system' && kids.length > 0}
      <button
        type="button"
        class="zoom"
        aria-label={`Zoom into ${node.item.name}`}
        onclick={() => { onzoom(node.item.id); }}>⤢</button
      >
    {/if}
  </div>
  {#if expanded && kids.length > 0}
    <ul class="kids" transition:slide={{ duration: 180 }}>
      {#each kids as kid (kid.item.id)}
        <TreeNode node={kid} depth={depth + 1} open={cascade} {cascade} {onzoom} />
      {/each}
    </ul>
  {/if}
</li>

<style>
  .node {
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border-radius: var(--radius-md);
    min-width: 0;
  }
  .row:hover {
    background: var(--color-surface-2);
  }
  .twisty,
  .zoom {
    flex: none;
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--color-text-dim);
    font-size: var(--text-lg);
    line-height: 1;
    cursor: pointer;
    transition: transform var(--transition-fast);
  }
  .twisty.open {
    transform: rotate(90deg);
  }
  .twisty-space {
    flex: none;
    width: 24px;
  }
  .name {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .name a {
    color: var(--color-text);
    font-weight: var(--weight-semibold);
    text-decoration: none;
  }
  .name a:hover {
    color: var(--color-accent);
  }
  .sub {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .count {
    flex: none;
    min-width: 22px;
    padding: 0 var(--space-1);
    border-radius: var(--radius-pill);
    background: var(--color-count-bg);
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    text-align: center;
  }
  .kids {
    margin: 0 0 0 calc(var(--space-4));
    padding: 0 0 0 var(--space-2);
    border-left: 1px solid var(--color-border);
  }
  @media (max-width: 767px) {
    .kids {
      margin-left: var(--space-2);
      padding-left: var(--space-1);
    }
    .row :global(.badge) {
      display: none;
    }
  }
</style>
