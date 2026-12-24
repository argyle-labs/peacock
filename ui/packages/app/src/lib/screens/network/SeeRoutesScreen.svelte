<script lang="ts">
  import type { Tile } from '$lib/proposed/plan';
  import { Badge, Card, HealthBadge, Tiles } from '@peacock/ui-kit';
  import type { RouteIndex } from '$lib/proposed/network';
  import { entityHref, hrefOf } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  type TileView = Tile & { href: string | null };

  let { view }: { view: RouteIndex } = $props();

  const tiles = $derived(
    view.tiles.map(tile => ({ ...tile, href: tile.target ? hrefOf(tile.target) : null })),
  );
</script>

<ScreenHead
  title={[{ text: 'Network' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<Tiles {tiles}>
  {#snippet value(tile: TileView)}<Txt value={tile.value} />{/snippet}
</Tiles>
<AttentionList items={view.attention} />

<Card title="Routes by entity">
  <ul class="sn-list">
    {#each view.entities as row (row.entity.id)}
      <li class="sn-row">
        <div class="sn-grow">
          <a class="sn-strong" href={entityHref(row.entity.id)}>{nameOf(row.entity)}</a>
          <Badge>{row.kindLabel}</Badge>
          {#if row.parent && row.parent.id !== row.entity.id}<span class="sn-dim"
              >on {nameOf(row.parent)}</span
            >{/if}
          <div class="sn-dim"><Addr value={row.primary} /> · {row.routes} routes</div>
        </div>
        <div class="sn-grow">
          <HealthBadge health={row.health} />
          <span class="sn-muted"><Txt value={row.headline} /></span>
        </div>
      </li>
    {/each}
  </ul>
</Card>

<Card title="Providers">
  <ul class="sn-list">
    {#each view.providers as provider (provider.id)}
      <li class="sn-row">
        <span class="sn-strong">{nameOf(provider.provider)}</span>
        <Badge>{provider.role}</Badge>
        <span class="sn-dim">on {nameOf(provider.host)}</span>
        <div class="sn-grow sn-muted"><Txt value={provider.detail} /></div>
        <HealthBadge health={provider.health} />
        <Actions actions={provider.actions} size="xs" />
      </li>
    {/each}
  </ul>
</Card>
