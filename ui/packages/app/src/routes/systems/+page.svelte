<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import {
    SectionHead,
    DataTable,
    Badge,
    Button,
    Drawer,
    Popover,
    StatusDot,
  } from '@peacock/ui-kit';
  import {
    systemsList,
    systemsGet,
    systemsDiscoveredList,
    systemsOffersList,
  } from '$lib/client/sdk.gen';
  import { unwrap } from '$lib/stores/runTool';
  import { toast } from '$lib/stores/notifications';
  import { createPoller } from '$lib/utils/polling';
  import { relTime, fmtUptime, fmtGb } from '$lib/utils/format';
  import { tableColumns, type Column } from '$lib/pages/descriptor';
  import { candidateSpecs, offerSpecs } from '$lib/pages/systemsCellSpecs';
  import type {
    MeshInstance,
    MeshDiscoveryRowDto,
    MeshPendingOfferDto,
    SystemState,
  } from '$lib/client/types.gen';

  interface Row {
    key: string;
    m: MeshInstance;
  }

  let rows = $state<Row[]>([]);
  let candidates = $state<MeshDiscoveryRowDto[]>([]);
  let inboundOffers = $state<MeshPendingOfferDto[]>([]);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let drawerOpen = $state(false);
  let openRoutePopover = $state<Record<string, boolean>>({});

  let detailOpen = $state(false);
  let detailLoading = $state(false);
  let detailError = $state<string | null>(null);
  let detail = $state<MeshInstance | null>(null);
  let detailKey = $state<string | null>(null);
  let detailSeq = 0;
  let detailAbort: AbortController | null = null;

  const stateTone: Record<SystemState, { ok: boolean | null; degraded: boolean }> = {
    up: { ok: true, degraded: false },
    busy: { ok: true, degraded: true },
    asleep: { ok: null, degraded: false },
    unreachable: { ok: false, degraded: false },
    stale: { ok: null, degraded: false },
  };

  function hostnameOf(m: MeshInstance): string {
    return m.label || m.system?.hostname || m.origin || m.id;
  }

  function normalizeRoute(v: string): string {
    return v
      .trim()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
      .replace(/\/.*$/, '')
      .toLowerCase();
  }

  function hostOf(addr: string): string {
    if (addr.startsWith('[')) return addr.slice(1, addr.indexOf(']'));
    const parts = addr.split(':');
    return parts.length === 2 ? (parts[0] ?? addr) : addr;
  }

  const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|\[::1\])(:\d+)?$/;

  function currentRoute(m: MeshInstance): string {
    if (m.route) return normalizeRoute(m.route);
    if (m.origin) return normalizeRoute(m.origin);
    if (m.role === 'local' && typeof window !== 'undefined') return window.location.host;
    return '';
  }

  function reachableRouteList(m: MeshInstance): { label: string; value: string }[] {
    return m.reachable_addrs
      .map(normalizeRoute)
      .filter(Boolean)
      .map(addr => {
        const host = hostOf(addr);
        const match = m.addresses.find(a => hostOf(a.value.toLowerCase()) === host);
        return { label: match?.kind_label ?? 'address', value: addr };
      });
  }

  function routeConfirmed(m: MeshInstance, current: string, routes: { value: string }[]): boolean {
    if (!current) return true;
    if (m.role === 'local' && LOOPBACK.test(current)) return true;
    return routes.some(x => x.value === current);
  }

  function healthOf(m: MeshInstance): { label: string; ok: boolean | null; degraded: boolean; title: string } {
    const tone = m.state ? stateTone[m.state] : { ok: null, degraded: false };
    const parts = [m.error, m.disk ? `disk ${m.disk.used_pct}% used on ${m.disk.path}` : null];
    if (m.last_seen_at) parts.push(`last seen ${relTime(Date.parse(m.last_seen_at), 'ms').text}`);
    return {
      label: m.state ?? m.health,
      ok: m.error ? false : tone.ok,
      degraded: tone.degraded || m.disk?.tone === 'warn',
      title: parts.filter(Boolean).join(' · '),
    };
  }

  async function openDetail(r: Row) {
    const seq = ++detailSeq;
    detailAbort?.abort();
    const ctrl = new AbortController();
    detailAbort = ctrl;
    detailOpen = true;
    detailLoading = true;
    detailError = null;
    detail = r.m;
    detailKey = r.key;
    try {
      const out = await unwrap(
        systemsGet({ path: { id: r.m.id }, query: { id: r.m.id }, signal: ctrl.signal }),
      );
      if (seq === detailSeq) detail = out;
    } catch (e) {
      if (seq === detailSeq) detailError = e instanceof Error ? e.message : String(e);
    } finally {
      if (seq === detailSeq) detailLoading = false;
    }
  }

  function closeDetail() {
    detailSeq++;
    detailAbort?.abort();
    detailAbort = null;
    detailOpen = false;
    detailLoading = false;
    detailKey = null;
  }

  async function refresh() {
    try {
      const page = await unwrap(systemsList({ query: { limit: 200 } }));
      const systems = page.items;
      rows = systems
        .map(m => ({ key: m.id || m.peer_id, m }))
        .sort((a, b) => Number(b.m.role === 'local') - Number(a.m.role === 'local'));
      const local = systems.find(m => m.role === 'local');
      if (local) {
        const ref = { path: { id: local.id }, query: { id: local.id, limit: 200 } };
        const [found, offers] = await Promise.all([
          unwrap(systemsDiscoveredList(ref)),
          unwrap(systemsOffersList(ref)),
        ]);
        candidates = found.items;
        inboundOffers = offers.items.filter(o => o.direction === 'inbound');
      }
      error = null;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      toast.error(`systems: ${error}`);
    } finally {
      loading = false;
    }
  }

  const drawerCount = $derived(candidates.length + inboundOffers.length);

  const poller = createPoller({ fn: refresh, intervalMs: 10000 });
  onMount(poller.start);
  onDestroy(() => {
    poller.stop();
    detailAbort?.abort();
  });
</script>

<svelte:head><title>systems · orca</title></svelte:head>

{#snippet hostnameCell(r: Row)}
  <button
    type="button"
    class="hostname-trigger"
    aria-haspopup="dialog"
    aria-expanded={detailOpen && detailKey === r.key}
    onclick={() => openDetail(r)}
  >
    {hostnameOf(r.m)}
  </button>
  {#if r.m.role === 'local'}
    <span class="this-system">(this system)</span>
  {/if}
  {#if r.m.error}
    <br /><span class="dim-error" title={r.m.error}
      ><span aria-hidden="true">⚠</span> {r.m.error}</span
    >
  {/if}
{/snippet}

{#snippet routeCell(r: Row)}
  {@const m = r.m}
  {@const current = currentRoute(m)}
  {@const routes = reachableRouteList(m)}
  {@const confirmed = routeConfirmed(m, current, routes)}
  <Popover
    align="start"
    width={260}
    ariaLabel={`Routes for ${hostnameOf(m)}`}
    bind:open={() => openRoutePopover[r.key] ?? false, v => (openRoutePopover[r.key] = v)}
  >
    {#snippet trigger()}
      <button
        type="button"
        class="route-trigger"
        aria-haspopup="dialog"
        aria-expanded={openRoutePopover[r.key] ?? false}
        onclick={() => (openRoutePopover[r.key] = !openRoutePopover[r.key])}
      >
        <span class="mono">{current || '—'}</span>
        {#if !confirmed}
          <span
            class="route-warn"
            role="img"
            aria-label="current route not in the reachable set"
            title="current route not in the reachable set">⚠</span
          >
        {/if}
      </button>
    {/snippet}
    <div class="route-list">
      {#if routes.length === 0}
        <p class="dim route-note">No LAN addresses reported</p>
      {:else}
        {#each routes as route (route.value)}
          <div class="route-row">
            <span class="dim">{route.label}</span>
            <span class="mono">{route.value}</span>
          </div>
        {/each}
      {/if}
    </div>
  </Popover>
{/snippet}

{#snippet versionCell(r: Row)}
  {r.m.version ?? '—'}
  {#if r.m.update_available && r.m.update_latest}
    <Badge tone="accent">{r.m.update_latest}</Badge>
  {/if}
{/snippet}

{#snippet daemonCell(r: Row)}
  {#if r.m.running == null}
    <Badge tone="neutral">unknown</Badge>
  {:else}
    <Badge tone={r.m.running ? 'success' : 'error'}>{r.m.running ? 'running' : 'stopped'}</Badge>
  {/if}
{/snippet}

{#snippet uptimeCell(r: Row)}
  {#if r.m.uptime_secs != null}
    {fmtUptime(r.m.uptime_secs)}
  {:else}
    <span class="dim">—</span>
  {/if}
{/snippet}

{#snippet healthCell(r: Row)}
  {@const h = healthOf(r.m)}
  <span class="health" title={h.title}>
    <StatusDot ok={h.ok} degraded={h.degraded} />
    {h.label}
  </span>
{/snippet}

<div class="page">
  <div class="page-header">
    <Button
      variant="secondary"
      ariaHaspopup="dialog"
      ariaExpanded={drawerOpen}
      onclick={() => (drawerOpen = true)}
    >
      Candidates &amp; offers
      {#if drawerCount > 0}
        <Badge tone="accent">{drawerCount}</Badge>
      {/if}
    </Button>
  </div>

  {#if error}
    <p class="banner-error" role="alert">Failed to refresh systems: {error}</p>
  {/if}

  <section>
    <DataTable
      columns={tableColumns([
        { key: 'hostname', label: 'Hostname', cell: hostnameCell },
        { key: 'route', label: 'Route', cell: routeCell },
        { key: 'version', label: 'Version', width: '120px', cell: versionCell },
        { key: 'daemon', label: 'Daemon', width: '110px', cell: daemonCell },
        { key: 'uptime', label: 'Uptime', width: '120px', cell: uptimeCell },
        { key: 'health', label: 'Health', width: '120px', cell: healthCell },
      ] satisfies Column<Row>[])}
      {rows}
      rowKey={(r: Row) => r.key}
      {loading}
      emptyText="No known systems"
    />
  </section>
</div>

<Drawer
  open={drawerOpen}
  title="Candidates & offers"
  width="min(560px, 90vw)"
  onclose={() => (drawerOpen = false)}
>
  <div class="drawer-body">
    <section>
      <SectionHead title="Candidates" />
      <DataTable
        columns={tableColumns([
          { key: 'hostname', label: 'Hostname', spec: candidateSpecs.hostname },
          { key: 'addr', label: 'Address', spec: candidateSpecs.addr },
          { key: 'invite', label: 'Can invite', width: '100px', spec: candidateSpecs.invite },
          { key: 'fp', label: 'Pubkey', spec: candidateSpecs.fp },
        ] satisfies Column<MeshDiscoveryRowDto>[])}
        rows={candidates}
        {loading}
        emptyText="No discovered candidates"
      />
    </section>

    <section>
      <SectionHead title="Inbound offers" />
      <DataTable
        columns={tableColumns([
          { key: 'hostname', label: 'Hostname', spec: offerSpecs.hostname },
          { key: 'addr', label: 'Address', spec: offerSpecs.addr },
          { key: 'inviter', label: 'Inviter', spec: offerSpecs.inviter },
          { key: 'ttl', label: 'Expires in', width: '100px', spec: offerSpecs.ttl },
        ] satisfies Column<MeshPendingOfferDto>[])}
        rows={inboundOffers}
        {loading}
        emptyText="No inbound offers"
      />
    </section>
  </div>
</Drawer>

<Drawer
  open={detailOpen}
  title={detail ? hostnameOf(detail) : 'System'}
  width="min(480px, 90vw)"
  onclose={closeDetail}
>
  <div class="drawer-body hw-body">
    {#if detailError}
      <p class="banner-error" role="alert">Failed to load system: {detailError}</p>
    {/if}
    {#if detailLoading && !detail}
      <p class="dim" role="status">Loading…</p>
    {:else if detail}
      {@const d = detail}
      {@const f = d.system}
      <section>
        <SectionHead title="Machine" />
        <div class="hw-grid">
          <span class="dim">Hostname</span>
          <span>{f?.fqdn ?? f?.hostname ?? '—'}</span>
          <span class="dim">Type</span>
          <span>{f?.system_type_label ?? f?.system_type ?? '—'}</span>
          <span class="dim">Virtualization</span>
          <span>{f?.virtualization ?? '—'}</span>
          <span class="dim">Cluster</span>
          <span>{f?.cluster ?? '—'}</span>
          <span class="dim">Address</span>
          <span class="mono">{[f?.primary_ipv4, f?.primary_ipv6].filter(Boolean).join(', ') || '—'}</span>
          <span class="dim">Version</span>
          <span>{d.version ?? '—'}{d.channel ? ` (${d.channel})` : ''}</span>
          <span class="dim">Uptime</span>
          <span>{d.uptime_secs != null ? fmtUptime(d.uptime_secs) : '—'}</span>
        </div>
      </section>
      {#if d.disk}
        <section>
          <SectionHead title="Storage (orca filesystem)" />
          <div class="hw-grid">
            <span class="dim">Path</span>
            <span class="mono">{d.disk.path}</span>
            <span class="dim">Used</span>
            <span>{d.disk.used_pct}%</span>
            <span class="dim">Free</span>
            <span>{d.disk.avail_gb != null ? fmtGb(d.disk.avail_gb) : '—'}</span>
          </div>
        </section>
      {/if}
      {#if f?.macs?.length}
        <section>
          <SectionHead title="Network" />
          <div class="hw-capabilities">
            {#each f.macs as mac (mac)}<Badge tone="neutral">{mac}</Badge>{/each}
          </div>
        </section>
      {/if}
    {/if}
  </div>
</Drawer>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }
  .page-header {
    display: flex;
    justify-content: flex-end;
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .drawer-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    padding: 0 var(--space-4) var(--space-4);
    overflow-y: auto;
  }
  .banner-error {
    background: color-mix(in srgb, var(--color-error) 15%, transparent);
    border: 1px solid var(--color-error);
    color: var(--color-error);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    margin: 0;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .dim-error {
    color: var(--color-error);
    font-size: var(--text-xs);
  }
  .this-system {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .route-trigger {
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--color-text);
  }
  .route-warn {
    color: var(--color-warning);
    font-size: var(--text-xs);
  }
  .route-list {
    padding: var(--space-2) var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .route-row {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    font-size: var(--text-xs);
  }
  .route-note {
    margin: 0;
  }
  .health {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .hostname-trigger {
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    color: var(--color-text);
    font-size: inherit;
    font-family: inherit;
    text-decoration: underline;
    text-decoration-color: transparent;
  }
  .hostname-trigger:hover {
    text-decoration-color: var(--color-text-dim);
  }
  .hw-grid {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
    margin-bottom: var(--space-2);
  }
  .hw-capabilities {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .hw-note {
    margin: var(--space-2) 0 0;
  }
</style>
