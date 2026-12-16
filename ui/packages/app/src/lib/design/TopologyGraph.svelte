<script lang="ts">
  import { pluginIconUrl } from '@peacock/ui-kit';
  import { design } from './source.svelte';
  import { childrenOf, type TreeItem } from './tree';
  import type { Status } from './types';

  interface Props {
    rootId: string | null;
    showExpectedDown: boolean;
    selected: string | null;
    onselect: (id: string) => void;
  }
  let { rootId, showExpectedDown, selected, onselect }: Props = $props();

  interface Placed {
    node: TreeItem;
    x: number;
    y: number;
    parent: Placed | null;
  }

  const DX = 112;
  const DY = 96;
  const PAD = 48;
  const COLOR: Record<Status, string> = {
    Healthy: 'var(--color-success)',
    Warning: 'var(--color-warning)',
    Failed: 'var(--color-error)',
    Info: 'var(--color-info)',
    Idle: 'var(--color-text-faint)',
    Planned: 'var(--color-text-faint)',
    Unknown: 'var(--color-border-strong)',
  };

  const data = $derived(design());
  const visible = (n: TreeItem) => showExpectedDown || n.item.status !== 'Idle';

  const layout = $derived.by(() => {
    const placed: Placed[] = [];
    let leaf = 0;
    let depthMax = 0;
    const walk = (node: TreeItem, depth: number, parent: Placed | null): Placed => {
      depthMax = Math.max(depthMax, depth);
      const kids =
        node.type === 'system'
          ? childrenOf(data.systems, data.services, node.item.id).filter(visible)
          : [];
      const self: Placed = { node, x: 0, y: PAD + depth * DY, parent };
      placed.push(self);
      if (kids.length === 0) {
        self.x = PAD + leaf * DX;
        leaf += 1;
      } else {
        const xs = kids.map(k => walk(k, depth + 1, self).x);
        self.x = ((xs[0] ?? 0) + (xs.at(-1) ?? 0)) / 2;
      }
      return self;
    };
    for (const root of childrenOf(data.systems, data.services, rootId).filter(visible)) {
      walk(root, 0, null);
    }
    return {
      placed,
      width: PAD * 2 + Math.max(0, leaf - 1) * DX,
      height: PAD * 2 + depthMax * DY + 16,
    };
  });

  function key(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onselect(id);
    }
  }
</script>

<div class="scroll">
  <svg
    width={layout.width}
    height={layout.height}
    viewBox={`0 0 ${String(layout.width)} ${String(layout.height)}`}
    role="group"
    aria-label="Network graph"
  >
    {#each layout.placed as p (p.node.item.id)}
      {#if p.parent}
        <path
          class="edge"
          d={`M ${String(p.parent.x)} ${String(p.parent.y + 18)} C ${String(p.parent.x)} ${String(p.y - 40)}, ${String(p.x)} ${String(p.parent.y + 40)}, ${String(p.x)} ${String(p.y - 18)}`}
        />
      {/if}
    {/each}
    {#each layout.placed as p (p.node.item.id)}
      {@const icon = pluginIconUrl(p.node.item.icon)}
      <g
        class="node"
        class:selected={selected === p.node.item.id}
        transform={`translate(${String(p.x)} ${String(p.y)})`}
        role="button"
        tabindex="0"
        aria-label={`${p.node.item.name}, ${p.node.item.status}`}
        aria-pressed={selected === p.node.item.id}
        onclick={() => {
          onselect(p.node.item.id);
        }}
        onkeydown={e => {
          key(e, p.node.item.id);
        }}
      >
        <circle r="18" style:stroke={COLOR[p.node.item.status]} />
        {#if icon}<image href={icon} x="-11" y="-11" width="22" height="22" />{:else}<g
            class="generic"
            aria-hidden="true"
            ><rect x="-8" y="-8" width="16" height="6" rx="1.5" /><rect
              x="-8"
              y="2"
              width="16"
              height="6"
              rx="1.5"
            /></g
          >{/if}
        <text y="34" text-anchor="middle">{p.node.item.name}</text>
      </g>
    {/each}
  </svg>
</div>

<style>
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  svg {
    display: block;
  }
  .edge {
    fill: none;
    stroke: var(--color-border-strong);
    stroke-width: 1.5;
  }
  .node {
    cursor: pointer;
    outline: none;
  }
  circle {
    fill: var(--color-surface);
    stroke-width: 3;
    transition: r var(--transition-fast);
  }
  .node:hover circle,
  .node:focus-visible circle,
  .node.selected circle {
    r: 22;
    fill: var(--color-accent-soft);
  }
  .generic rect {
    fill: none;
    stroke: var(--color-text-muted);
    stroke-width: 2;
  }
  text {
    fill: var(--color-text);
    font-size: 12px;
  }
</style>
