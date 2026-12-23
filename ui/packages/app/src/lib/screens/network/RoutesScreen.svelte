<script lang="ts">
  import { Badge } from '@peacock/ui-kit';
  import type { RouteIndex } from '$lib/proposed/network';
  import type { Target } from '$lib/proposed/plan';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import HealthBadge from '../shared/HealthBadge.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import Tiles from '../shared/Tiles.svelte';
  import { entityKind } from './networkLabels';

  let {
    view,
    hrefOf,
    entityHref,
  }: {
    view: RouteIndex;
    hrefOf: (target: Target) => string;
    entityHref: (id: string) => string;
  } = $props();
</script>

<PageHead title="Network" health={view.health} headline={view.headline} />
<Tiles tiles={view.tiles} {hrefOf} />

<Card title="Routes by entity">
  <ul class="sn-list">
    {#each view.entities as row (row.entity.id)}
      <li class="sn-row">
        <div class="sn-grow">
          <a class="sn-strong" href={entityHref(row.entity.id)}>{row.entity.name}</a>
          <Badge>{entityKind[row.entity.kind]}</Badge>
          {#if row.parent && row.parent.id !== row.entity.id}<span class="sn-dim"
              >on {row.parent.name}</span
            >{/if}
          <div class="sn-dim"><Addr value={row.primary} /> · {row.routes} routes</div>
        </div>
        <div class="sn-grow">
          <HealthBadge health={row.health} />
          <span class="sn-muted">{row.headline}</span>
        </div>
      </li>
    {/each}
  </ul>
</Card>

<Card title="Providers">
  <ul class="sn-list">
    {#each view.providers as provider (provider.name)}
      <li class="sn-row">
        <span class="sn-strong">{provider.name}</span>
        <Badge>{provider.role}</Badge>
        <span class="sn-dim">on {provider.system.name}</span>
        <div class="sn-grow sn-muted">{provider.detail}</div>
        <HealthBadge health={provider.health} />
      </li>
    {/each}
  </ul>
</Card>
