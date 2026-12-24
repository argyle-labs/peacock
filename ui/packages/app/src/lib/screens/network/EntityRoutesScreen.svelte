<script lang="ts">
  import { Badge, Card } from '@peacock/ui-kit';
  import type { EntityRoutes, RouteRow } from '$lib/proposed/network';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { realization } from './labels';

  let { view }: { view: EntityRoutes } = $props();

  const cell = (route: RouteRow, context: string) =>
    route.realizations.find(r => r.context === context);

  const shown = (route: RouteRow) => {
    if (route.port === null || route.port === undefined) return route.value;
    const host = route.value.includes(':') ? `[${route.value}]` : route.value;
    return `${host}:${String(route.port)}`;
  };
</script>

<ScreenHead
  title={[{ ref: view.entity }, { text: ' routes' }]}
  subtitle={view.parent && view.parent.id !== view.entity.id
    ? [{ text: `${view.kindLabel} on ` }, { ref: view.parent }]
    : [{ text: view.kindLabel }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>

<AttentionList items={view.attention} linkTargets={false} />

<Card title="Where each route is realized">
  <div class="sn-scroll">
    <table class="sn-table matrix">
      <thead>
        <tr>
          <th scope="col">Route</th>
          {#each view.contexts as c (c.context)}<th scope="col">{c.label}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each view.routes as route (route.id)}
          <tr>
            <th scope="row">
              <div class="kind">{route.kindLabel ?? route.kind}</div>
              <Addr value={shown(route)} />
              <div class="sn-dim">
                {route.register ? 'registered' : 'observed'}{route.source
                  ? ` · ${route.source}`
                  : ''}{route.enabled === false ? ' · disabled' : ''}
              </div>
            </th>
            {#each view.contexts as c (c.context)}
              {@const r = cell(route, c.context)}
              <td>
                {#if r}
                  {#if r.provider}<div class="provider">{nameOf(r.provider)}</div>{/if}
                  <Badge tone={realization[r.state].tone}>{realization[r.state].label}</Badge>
                  <div class="sn-dim detail"><Txt value={r.detail} /></div>
                {:else}
                  <span class="sn-dim">not used</span>
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</Card>

<style>
  .matrix th[scope='row'] {
    min-width: 200px;
  }
  .matrix td {
    min-width: 130px;
  }
  .kind {
    font-weight: var(--weight-semibold);
    color: var(--color-text);
  }
  .provider {
    font-weight: var(--weight-medium);
    margin-bottom: var(--space-1);
  }
  .detail {
    margin-top: var(--space-1);
  }
</style>
