<script lang="ts">
  import { Card } from '@peacock/ui-kit';
  import type { TopologyView } from '$lib/proposed/page';
  import type { Uuid } from '$lib/proposed/plan';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import TopologyTree from './TopologyTree.svelte';

  let {
    view,
    filterHref,
    onopen,
  }: { view: TopologyView; filterHref: (id: Uuid | null) => string; onopen: (id: Uuid) => void } =
    $props();
</script>

<ScreenHead
  title={[{ text: 'Topology' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<nav class="filters" aria-label="Show">
  {#each view.filters as filter (filter.id ?? 'all')}
    <a class="chip" href={filterHref(filter.id)} aria-current={filter.current ? 'page' : undefined}
      ><Txt value={filter.label} /></a
    >
  {/each}
</nav>
<AttentionList items={view.attention} />
<Card>
  <div class="canvas" role="group" aria-label="Topology tree">
    <TopologyTree nodes={view.roots} {onopen} />
  </div>
</Card>

<style>
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .chip {
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: 999px;
    color: var(--color-text-muted);
    font-size: var(--text-xs);
    text-decoration: none;
  }
  .chip[aria-current='page'] {
    background: var(--color-accent);
    border-color: var(--color-accent);
    color: var(--color-bg);
  }
  .canvas {
    overflow-x: auto;
    padding: var(--space-2) 0;
    margin-left: calc(-1 * var(--space-5));
  }
</style>
