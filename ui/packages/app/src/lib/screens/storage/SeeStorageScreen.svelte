<script lang="ts">
  import type { Tile } from '$lib/proposed/plan';
  import { Card, HealthBadge, ProgressBar, Tiles } from '@peacock/ui-kit';
  import type { Uuid } from '$lib/proposed/plan';
  import type { StorageOverview } from '$lib/proposed/storage';
  import { hrefOf, scopedHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import ScopeChips from './ScopeChips.svelte';

  type TileView = Tile & { href: string | null };

  let { view }: { view: StorageOverview } = $props();

  const scopeHref = (id: Uuid | null) => scopedHref('/storage', id);
  const tiles = $derived(
    view.tiles.map(tile => ({ ...tile, href: tile.target ? hrefOf(tile.target) : null })),
  );
</script>

<ScreenHead
  title={view.title}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<ScopeChips scopes={view.scopes} {scopeHref} />
<Tiles {tiles}>
  {#snippet value(tile: TileView)}<Txt value={tile.value} />{/snippet}
</Tiles>

<AttentionList items={view.attention} />

<Card title="Systems">
  <ul class="sn-list">
    {#each view.systems as row (row.system.id)}
      <li class="sn-row">
        <div class="sn-grow">
          <a class="sn-strong" href={scopeHref(row.system.id)}>{nameOf(row.system)}</a>
          <div class="sn-dim"><Txt value={row.summary} /></div>
        </div>
        <div class="capacity">
          <ProgressBar value={row.usage.percent} warn={100} crit={100} />
          <span class="sn-dim"><Txt value={row.usage.label} /></span>
        </div>
        <div class="sn-grow">
          <HealthBadge health={row.health} />
          <span class="sn-muted"><Txt value={row.headline} /></span>
        </div>
      </li>
    {/each}
  </ul>
</Card>

<Card title="How storage connects">
  <ol class="sn-list">
    {#each view.flows as flow (flow.id)}
      <li class="flow">
        {#each flow.nodes as node, i (i)}
          {#if i > 0}<span class="arrow" aria-hidden="true">→</span>{/if}
          <span class="node"><Txt value={node} /></span>
        {/each}
      </li>
    {/each}
  </ol>
  <p class="sn-dim"><Txt value={view.flowNote} /></p>
</Card>

<style>
  .capacity {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    width: 180px;
  }
  .flow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .node {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    background: var(--color-bg);
  }
  .arrow {
    color: var(--color-text-dim);
  }
</style>
