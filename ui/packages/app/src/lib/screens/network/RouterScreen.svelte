<script lang="ts">
  import { Badge } from '@peacock/ui-kit';
  import type { RouterProduct, RouterView } from '$lib/proposed/network';
  import type { Target } from '$lib/proposed/plan';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import HealthBadge from '../shared/HealthBadge.svelte';
  import LinkBar from '../shared/LinkBar.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import Tiles from '../shared/Tiles.svelte';

  let {
    view,
    hrefOf,
    routerHref,
    entityHref,
  }: {
    view: RouterView;
    hrefOf: (target: Target) => string;
    routerHref: (id: string) => string;
    entityHref: (id: string) => string;
  } = $props();

  const products: Record<RouterProduct, string> = {
    opnsense: 'OPNsense',
    openwrt: 'OpenWrt',
    mikrotik: 'MikroTik',
    unifi: 'UniFi',
  };
  const routers = $derived(
    view.routers.map(router => ({
      label: `${router.name} · ${products[router.product]}`,
      href: routerHref(router.id),
      current: router.id === view.router.id,
    })),
  );
  const support = (feature: string) => view.capabilities.find(c => c.feature === feature);
</script>

<PageHead
  title={`Router · ${view.router.name}`}
  subtitle={`${products[view.router.product]} on ${view.system.name}`}
  health={view.health}
  headline={view.headline}
/>
<LinkBar label="Router" variant="chips" items={routers} />
<Tiles tiles={view.tiles} {hrefOf} />

<Card title="Capabilities">
  <ul class="caps">
    {#each view.capabilities as capability (capability.feature)}
      <li>
        <Badge tone={capability.supported ? 'success' : 'warning'}>{capability.label}</Badge>
        <span class="sn-dim">{capability.detail}</span>
      </li>
    {/each}
  </ul>
</Card>

<div class="sn-grid">
  <Card title="WAN">
    <ul class="sn-list">
      {#each view.wans as wan (wan.name)}
        <li class="sn-row">
          <span class="sn-strong">{wan.name}</span>
          <Addr value={wan.address} />
          <span class="sn-dim">{wan.latencyMs} ms · {wan.lossPct}% loss</span>
          <HealthBadge health={wan.health} />
        </li>
      {/each}
    </ul>
  </Card>
  <Card title="VLANs">
    <ul class="sn-list">
      {#each view.vlans as vlan (vlan.id)}
        <li class="sn-row">
          <span class="sn-strong">{vlan.name}</span>
          <Badge>VLAN {vlan.id}</Badge>
          <Addr value={vlan.subnet} />
          <span class="sn-dim">{vlan.dhcp ? 'DHCP on' : 'Static'}</span>
        </li>
      {/each}
    </ul>
  </Card>
  <Card title="DHCP reservations">
    {#snippet trailing()}<span class="sn-dim">{view.leases} leases</span>{/snippet}
    <ul class="sn-list">
      {#each view.reservations as reservation (reservation.mac)}
        <li class="sn-row">
          {#if reservation.routeEntity}
            <a class="sn-strong" href={entityHref(reservation.routeEntity)}>{reservation.name}</a>
          {:else}
            <span class="sn-strong">{reservation.name}</span>
          {/if}
          <Addr value={reservation.address} />
          <span class="sn-dim"><Addr value={reservation.mac} /></span>
        </li>
      {/each}
    </ul>
  </Card>
  <Card title="Port forwards">
    <ul class="sn-list">
      {#each view.forwards as forward (forward.name)}
        <li class="sn-row">
          {#if forward.routeEntity}
            <a class="sn-strong" href={entityHref(forward.routeEntity)}>{forward.name}</a>
          {:else}
            <span class="sn-strong">{forward.name}</span>
          {/if}
          <span class="sn-dim">{forward.protocol} {forward.external} →</span>
          <Addr value={forward.internal} />
        </li>
      {/each}
    </ul>
  </Card>
  <Card title="Firewall rules">
    {#snippet trailing()}
      {#if support('aliases')?.supported === false}<Badge tone="warning">aliases expanded</Badge
        >{/if}
    {/snippet}
    <ul class="sn-list">
      {#each view.rules as rule (rule.name)}
        <li class="sn-row">
          <Badge tone={rule.action === 'pass' ? 'success' : 'error'}>{rule.action}</Badge>
          <span class="sn-strong">{rule.name}</span>
          <span class="sn-dim"
            ><Addr value={rule.source} /> → <Addr value={rule.destination} /></span
          >
        </li>
      {/each}
    </ul>
  </Card>
  <Card title="VPN">
    {#snippet trailing()}<span class="sn-dim">{support('vpn')?.detail}</span>{/snippet}
    <ul class="sn-list">
      {#each view.vpns as vpn (vpn.name)}
        <li class="sn-row">
          <span class="sn-strong">{vpn.name}</span>
          <Badge>{vpn.kind}</Badge>
          <span class="sn-dim sn-grow">{vpn.detail}</span>
          <HealthBadge health={vpn.health} />
        </li>
      {/each}
    </ul>
  </Card>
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
