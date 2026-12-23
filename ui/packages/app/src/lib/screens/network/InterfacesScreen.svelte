<script lang="ts">
  import { Badge, Button, type Tone } from '@peacock/ui-kit';
  import type { InterfaceKind, InterfaceList, InterfaceView } from '$lib/proposed/network';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import LinkBar from '../shared/LinkBar.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import { routeKind } from './networkLabels';

  let {
    view,
    busy,
    editError,
    systemHref,
    onMtu,
  }: {
    view: InterfaceList;
    busy: boolean;
    editError: string | null;
    systemHref: (id: string) => string;
    onMtu: (iface: InterfaceView, mtu: number) => void;
  } = $props();

  let editing = $state<string | null>(null);
  let mtu = $state(1500);

  $effect(() => {
    if (view.system.id) editing = null;
  });

  const kinds: Record<InterfaceKind, string> = {
    ethernet: 'Ethernet',
    bridge: 'Bridge',
    vlan: 'VLAN',
    bond: 'Bond',
    wireguard: 'WireGuard',
    tailscale: 'Tailscale',
  };
  const states: Record<InterfaceView['state'], { label: string; tone: Tone }> = {
    up: { label: 'up', tone: 'success' },
    down: { label: 'down', tone: 'error' },
    no_carrier: { label: 'no carrier', tone: 'neutral' },
  };
  const systems = $derived(
    view.systems.map(system => ({
      label: system.name,
      href: systemHref(system.id),
      current: system.id === view.system.id,
    })),
  );

  function submit(e: SubmitEvent, iface: InterfaceView) {
    e.preventDefault();
    onMtu(iface, mtu);
  }
</script>

<PageHead
  title={`Interfaces on ${view.system.name}`}
  subtitle={view.manager}
  health={view.health}
  headline={view.headline}
/>
<LinkBar label="System" variant="chips" items={systems} />

<Card>
  <ul class="sn-list">
    {#each view.interfaces as iface (iface.name)}
      <li class="iface">
        <div class="sn-row head">
          <span class="sn-strong name">{iface.name}</span>
          <Badge>{kinds[iface.kind]}{iface.vlanId !== null ? ` ${String(iface.vlanId)}` : ''}</Badge
          >
          <Badge tone={states[iface.state].tone}>{states[iface.state].label}</Badge>
          <span class="sn-dim">
            {iface.speedMbps ? `${String(iface.speedMbps / 1000)} Gb/s · ` : ''}MTU {iface.mtu}
          </span>
          <div class="sn-grow"></div>
          {#if view.editable}
            <Button
              size="xs"
              variant="ghost"
              ariaLabel={`Change MTU on ${iface.name}`}
              onclick={() => {
                editing = editing === iface.name ? null : iface.name;
                mtu = iface.mtu;
              }}
            >
              Change MTU
            </Button>
          {/if}
        </div>
        <div class="facts">
          {#each iface.addresses as address (address.cidr)}<Addr value={address.cidr} />{/each}
          {#if iface.mac}<span class="sn-dim">MAC <Addr value={iface.mac} /></span>{/if}
          {#if iface.members.length}<span class="sn-dim">Members {iface.members.join(', ')}</span
            >{/if}
          {#if iface.carries.length}
            <span class="sn-dim"
              >Carries {iface.carries.map(kind => routeKind[kind]).join(', ')}</span
            >
          {/if}
        </div>
        {#if editing === iface.name}
          <form
            class="sn-form"
            onsubmit={e => {
              submit(e, iface);
            }}
          >
            <label class="sn-field">
              MTU for {iface.name}
              <input type="number" bind:value={mtu} min="1280" max="9216" />
            </label>
            <Button type="submit" disabled={busy}>Preview</Button>
          </form>
          {#if editError}<p class="sn-error" role="alert">{editError}</p>{/if}
          <p class="sn-dim">
            Changes roll back automatically unless {view.system.name} answers on the mesh within 120 s.
          </p>
        {/if}
      </li>
    {/each}
  </ul>
</Card>

<style>
  .iface {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
    border-bottom: 1px solid var(--color-border);
  }
  .iface:last-child {
    border-bottom: 0;
  }
  .head {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .name {
    font-family: var(--font-mono);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
  }
</style>
