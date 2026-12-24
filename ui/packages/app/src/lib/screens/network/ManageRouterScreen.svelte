<script lang="ts">
  import type { Tile } from '$lib/proposed/plan';
  import { Badge, Card, HealthBadge, LinkBar, Tiles } from '@peacock/ui-kit';
  import type { RouterView } from '$lib/proposed/network';
  import { entityHref, hrefOf, routerHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import Actions from '../shared/Actions.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  type TileView = Tile & { href: string | null };

  let { view }: { view: RouterView } = $props();

  const routers = $derived(
    view.routers.map(router => ({
      label: `${nameOf(router)} · ${router.productLabel}`,
      href: routerHref(router.id),
      current: router.id === view.router.id,
    })),
  );
  const tiles = $derived(
    view.tiles.map(tile => ({ ...tile, href: tile.target ? hrefOf(tile.target) : null })),
  );
</script>

<ScreenHead
  title={[{ text: 'Router · ' }, { ref: view.router }]}
  subtitle={[{ text: `${view.router.productLabel} on ` }, { ref: view.host }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<LinkBar label="Router" variant="chips" items={routers} />
<Tiles {tiles}>
  {#snippet value(tile: TileView)}<Txt value={tile.value} />{/snippet}
</Tiles>
<AttentionList items={view.attention} linkTargets={false} />

<Card title="Capabilities">
  <ul class="caps">
    {#each view.capabilities as capability (capability.id)}
      <li>
        <Badge tone={capability.supported ? 'success' : 'warning'}>{capability.label}</Badge>
        <span class="sn-dim"><Txt value={capability.detail} /></span>
      </li>
    {/each}
  </ul>
</Card>

<div class="sn-grid">
  {#each view.sections as section (section.id)}
    <Card title={section.title}>
      {#snippet trailing()}<Actions actions={section.actions} size="xs" />{/snippet}
      {#if section.note}<p class="sn-dim"><Txt value={section.note} /></p>{/if}
      <ul class="sn-list">
        {#each section.items as item (item.id)}
          <li class="sn-row">
            <div class="sn-grow">
              {#if item.owner}
                <a class="sn-strong" href={entityHref(item.owner.id)}><Txt value={item.name} /></a>
              {:else}
                <span class="sn-strong"><Txt value={item.name} /></span>
              {/if}
              <div class="sn-dim"><Txt value={item.summary} /></div>
            </div>
            {#if item.health}<HealthBadge health={item.health} />{/if}
            <Actions actions={item.actions} size="xs" />
          </li>
        {/each}
      </ul>
    </Card>
  {/each}
</div>

<style>
  .caps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .caps li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
