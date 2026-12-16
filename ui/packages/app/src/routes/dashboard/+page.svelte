<script lang="ts">
  import { Badge, Button, Card, Icon, MetricRow } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import StatusBadge from '$lib/design/StatusBadge.svelte';
  import Tile from '$lib/design/Tile.svelte';
  import TileGrid from '$lib/design/TileGrid.svelte';
  import { resolve } from '$app/paths';
  import { serviceHref, systemHref, targetHref, type Target } from '$lib/design/links';
  import { actions, design, personName } from '$lib/design/source.svelte';

  const data = $derived(design());
  const hosts = $derived(data.systems.filter(s => s.kind === 'host' || s.kind === 'device'));
  const stopped = $derived(data.services.filter(s => !s.running));
  const streams = $derived(data.services.flatMap(svc => svc.streams.map(st => ({ svc, st }))));
  const owners = $derived([...data.systems, ...data.services]);
  const updates = $derived(
    owners.flatMap(o =>
      o.updates.filter(u => u.state !== 'done').map(u => ({ o, u, system: 'os' in o })),
    ),
  );
  const failed = $derived(
    owners.flatMap(o =>
      o.backups.filter(b => b.status === 'Failed').map(b => ({ o, b, system: 'os' in o })),
    ),
  );
  const pending = $derived(data.requests.filter(r => r.status === 'pending'));
  const down = $derived(hosts.filter(h => h.status === 'Failed').length);
  const MANAGE: { label: string; target: Extract<Target, { kind: 'page' }> }[] = [
    { label: 'Plugins', target: { kind: 'page', path: '/plugins' } },
    { label: 'People', target: { kind: 'page', path: '/people' } },
    { label: 'Backups', target: { kind: 'page', path: '/backups' } },
    { label: 'Jobs', target: { kind: 'page', path: '/jobs' } },
    { label: 'New service', target: { kind: 'page', path: '/services/new' } },
    { label: 'Home control', target: { kind: 'page', path: '/kiosk' } },
    { label: 'Set up orca', target: { kind: 'page', path: '/setup' } },
  ];
  const ownerHref = (id: string, system: boolean) => (system ? systemHref(id) : serviceHref(id));
</script>

<svelte:head><title>Dashboard · orca</title></svelte:head>

<PageHeader title="Dashboard" sub={`${String(hosts.length)} systems · ${String(down)} down`} />

<TileGrid>
  <Tile
    label="Stopped services"
    value={stopped.length}
    status={stopped.length ? 'Warning' : 'Healthy'}
  />
  <Tile label="Streams" value={streams.length} sub="playing now" />
  <Tile label="Updates" value={updates.length} status={updates.length ? 'Info' : 'Healthy'} />
  <Tile
    label="Failed backups"
    value={failed.length}
    status={failed.length ? 'Failed' : 'Healthy'}
  />
  <Tile label="Requests" value={pending.length} sub="waiting" href={resolve('/requests')} />
</TileGrid>

{#if data.systems.length === 0}
  <Empty text="orca hasn't reported any systems yet." />
{:else}
  <div class="fleet-wide">
    <Card title="Fleet">
      <div class="fleet">
        {#each hosts as h (h.id)}
          <div class="host">
            <a href={systemHref(h.id)}><Icon name={h.icon} size={18} label="" /> {h.name}</a>
            {#if h.status === 'Failed'}
              <StatusBadge status={h.status} />
            {:else if h.usage}
              <MetricRow label="CPU" valueText={`${String(h.usage.cpu)}%`} pct={h.usage.cpu} />
              <MetricRow label="Mem" valueText={`${String(h.usage.mem)}%`} pct={h.usage.mem} />
              <MetricRow label="Disk" valueText={`${String(h.usage.disk)}%`} pct={h.usage.disk} />
            {:else}
              <span class="dim">No usage reported</span>
            {/if}
          </div>
        {/each}
      </div>
    </Card>
  </div>

  <div class="cols">
    <Card title="Manage">
      <ul class="manage">
        {#each MANAGE as m (m.target.path)}
          <li><a href={targetHref(m.target)}>{m.label}</a></li>
        {/each}
      </ul>
    </Card>

    {#if data.issues.length > 0}
      <Card title="Needs attention" count={data.issues.length}>
        <Rows>
          {#each data.issues as issue (issue.id)}
            <li>
              <StatusBadge status={issue.status} />
              <span class="grow"
                ><a href={targetHref(issue.target)}>{issue.title}</a>
                <span class="dim">{issue.sub}</span></span
              >
            </li>
          {/each}
        </Rows>
      </Card>
    {/if}

    <Card title="Stopped services" count={stopped.length}>
      {#if stopped.length === 0}
        <p class="dim">
          {data.services.length === 0
            ? "orca doesn't report services yet."
            : 'Everything is running.'}
        </p>
      {:else}
        <Rows>
          {#each stopped as s (s.id)}
            <li>
              <Icon name={s.icon} size={20} label="" />
              <span class="grow"
                ><a href={serviceHref(s.id)}>{s.name}</a> <span class="dim">{s.app}</span></span
              >
              <Button
                size="sm"
                onclick={() => {
                  actions().setRunning(s.id, true);
                }}>Start</Button
              >
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>

    <Card title="Playing now" count={streams.length}>
      {#if streams.length === 0}
        <p class="dim">Nobody is watching.</p>
      {:else}
        <Rows>
          {#each streams as { svc, st } (st.id)}
            <li>
              <span class="grow"
                ><strong>{st.title}</strong>
                <span class="dim">{st.user} on <a href={serviceHref(svc.id)}>{svc.name}</a></span
                ></span
              >
              <Badge tone={st.mode === 'transcode' ? 'warning' : 'success'}
                >{st.mode === 'transcode' ? 'Transcode' : 'Direct'}</Badge
              >
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>

    <Card title="Updates" count={updates.length}>
      {#if updates.length === 0}
        <p class="dim">Everything is up to date.</p>
      {:else}
        <Rows>
          {#each updates as { o, u, system } (`${o.id}-${u.id}`)}
            <li>
              <span class="grow"
                ><a href={ownerHref(o.id, system)}>{o.name}</a>
                <span class="dim">{u.name} → {u.to}</span></span
              >
              {#if u.state === 'updating'}
                <span class="dim">Updating…</span>
              {:else}
                <Button
                  size="sm"
                  onclick={() => {
                    actions().applyUpdate(o.id, u.id);
                  }}>Update</Button
                >
              {/if}
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>

    <Card title="Failed backups" count={failed.length}>
      {#if failed.length === 0}
        <p class="dim">Every backup passed.</p>
      {:else}
        <Rows>
          {#each failed as { o, b, system } (`${o.id}-${b.id}`)}
            <li>
              <span class="grow"
                ><a href={ownerHref(o.id, system)}>{o.name}</a>
                <span class="dim">{b.name} → {b.destination}</span></span
              >
              <Button
                size="sm"
                disabled={b.state === 'running'}
                onclick={() => {
                  actions().runBackup(o.id, b.id);
                }}>{b.state === 'running' ? 'Running…' : 'Run now'}</Button
              >
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>

    <Card title="Requests" count={pending.length}>
      {#if pending.length === 0}
        <p class="dim">No requests waiting.</p>
      {:else}
        <Rows>
          {#each pending.slice(0, 3) as r (r.id)}
            <li>
              <span class="grow"
                >{personName(r.user)}
                <span class="dim"
                  >wants {r.kind === 'access'
                    ? (data.services.find(s => s.id === r.target)?.name ?? r.target)
                    : r.target}</span
                ></span
              >
            </li>
          {/each}
        </Rows>
        <a class="all" href={resolve('/requests')}>Review requests</a>
      {/if}
    </Card>
  </div>
{/if}

<style>
  .cols {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: var(--space-4);
    align-items: start;
  }
  .manage {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .manage a {
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .fleet-wide {
    margin-bottom: var(--space-4);
  }
  .fleet {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
    gap: var(--space-3);
  }
  .host {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  .host a {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--color-text);
    font-weight: var(--weight-semibold);
    text-decoration: none;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .all {
    display: inline-block;
    margin-top: var(--space-2);
    color: var(--color-accent);
    font-size: var(--text-sm);
  }
</style>
