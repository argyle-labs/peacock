<script lang="ts">
  import { Tiles } from '@peacock/ui-kit';
  import type { SeamPage } from '$lib/proposed/page';
  import type { Tile } from '$lib/proposed/plan';
  import { hrefOf } from '$lib/proposed/targets';
  import Actions from '../shared/Actions.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import Blocks from './Blocks.svelte';

  type TileView = Tile & { href: string | null };

  let { view }: { view: SeamPage } = $props();

  const tiles = $derived(
    view.tiles.map(tile => ({ ...tile, href: tile.target ? hrefOf(tile.target) : null })),
  );
</script>

<ScreenHead
  title={view.title}
  subtitle={view.subtitle}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>
{#if tiles.length}
  <Tiles {tiles}>
    {#snippet value(tile: TileView)}<Txt value={tile.value} />{/snippet}
  </Tiles>
{/if}
<AttentionList items={view.attention} />
<div class="sn-grid">
  <Blocks blocks={view.blocks} />
</div>
