<script lang="ts">
  import { Tween } from 'svelte/motion';
  import { page } from '$app/state';
  import { Badge, Button, Card, Chart, Icon, ProgressBar, Spinner } from '@peacock/ui-kit';
  import BackupsCard from '$lib/design/BackupsCard.svelte';
  import Breadcrumb from '$lib/design/Breadcrumb.svelte';
  import Empty from '$lib/design/Empty.svelte';
  import MountShare from '$lib/design/MountShare.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import RoutesCard from '$lib/design/RoutesCard.svelte';
  import Stack from '$lib/design/Stack.svelte';
  import Tabs from '$lib/design/Tabs.svelte';
  import Tile from '$lib/design/Tile.svelte';
  import TileGrid from '$lib/design/TileGrid.svelte';
  import UpdatesCard from '$lib/design/UpdatesCard.svelte';
  import SettingField from '$lib/design/SettingField.svelte';
  import { serviceHref, systemHref } from '$lib/design/links';
  import { actions as act, design, serviceById, systemById } from '$lib/design/source.svelte';

  const TABS = [
    'Overview',
    'Connections',
    'Libraries',
    'Storage',
    'Routes',
    'Logs',
    'Metrics',
    'Backups',
    'Settings',
  ] as const;
  type Tab = (typeof TABS)[number];

  let tab = $state<Tab>('Overview');
  let mounting = $state(false);
  const id = $derived(page.params.id ?? '');
  const svc = $derived(serviceById(id));
  const host = $derived(svc ? systemById(svc.host) : undefined);
  const hostParent = $derived(host?.parent ? systemById(host.parent) : undefined);
  const streams = $derived(svc?.streams ?? []);
  const transcodes = Tween.of(() => streams.filter(s => s.mode === 'transcode').length, {
    duration: 400,
  });
  const directs = Tween.of(() => streams.filter(s => s.mode === 'direct').length, {
    duration: 400,
  });
  const toPoints = (values: number[]) =>
    values.map((v, i) => ({
      x: (i * 400) / Math.max(1, values.length - 1),
      y: 90 - (v / 100) * 90,
    }));
  const shareOf = (shareId: string) =>
    design()
      .systems.flatMap(s => s.shares.map(sh => ({ sh, on: s })))
      .find(x => x.sh.id === shareId);
</script>

<svelte:head><title>{svc?.name ?? 'Service'} · orca</title></svelte:head>

{#if !svc}
  <Empty text="This service isn't known to orca." />
{:else}
  <Breadcrumb
    crumbs={[
      { label: 'Network', target: { kind: 'page', path: '/network' } as const },
      ...(hostParent
        ? [{ label: hostParent.name, target: { kind: 'system', id: hostParent.id } as const }]
        : []),
      ...(host ? [{ label: host.name, target: { kind: 'system', id: host.id } as const }] : []),
      { label: svc.name },
    ]}
  />
  <PageHeader
    title={svc.name}
    icon={svc.icon}
    status={svc.status}
    sub={`${svc.app} ${svc.version} · on ${host?.name ?? 'unknown'} · ${svc.uptime}`}
  >
    {#snippet actions()}
      <Button size="sm" variant="primary" onclick={() => window.open(svc.url, '_blank')}
        >Open</Button
      >
      {#if svc.running}
        <Button
          size="sm"
          onclick={() => {
            act().setRunning(svc.id, false);
          }}>Stop</Button
        >
      {:else}
        <Button
          size="sm"
          onclick={() => {
            act().setRunning(svc.id, true);
          }}>Start</Button
        >
      {/if}
    {/snippet}
  </PageHeader>
  <Tabs tabs={TABS} value={tab} onchange={(t: Tab) => (tab = t)} label="Service sections" />

  {#if tab === 'Overview'}
    <Stack>
      <TileGrid>
        <Tile label="Transcoding" value={Math.round(transcodes.current)} sub="streams" />
        <Tile label="Direct play" value={Math.round(directs.current)} sub="streams" />
        <Tile
          label="CPU"
          value={`${String(svc.usage.cpu)}%`}
          sub={`${String(svc.usage.mem)}% memory`}
        />
        <Tile label="Storage" value={svc.mounts.length} sub="mounts" />
      </TileGrid>
      {#if svc.libraries.length > 0 || streams.length > 0}
        <Card title="Now playing" count={streams.length}>
          {#if streams.length === 0}
            <Empty text="Nobody is watching right now." />
          {:else}
            <Rows>
              {#each streams as s (s.id)}
                <li>
                  <span class="grow"
                    ><strong>{s.title}</strong> <span class="dim">{s.user} · {s.device}</span></span
                  >
                  <Badge tone={s.mode === 'transcode' ? 'warning' : 'success'}
                    >{s.mode === 'transcode' ? 'Transcode' : 'Direct'}</Badge
                  >
                  <span class="meter"><ProgressBar value={s.progress} warn={101} crit={101} /></span
                  >
                </li>
              {/each}
            </Rows>
          {/if}
        </Card>
      {/if}
      <UpdatesCard ownerId={svc.id} updates={svc.updates} />
    </Stack>
  {:else if tab === 'Libraries'}
    <Card title="Libraries" count={svc.libraries.length}>
      {#snippet actions()}
        {#if svc.libraries.length > 0}
          <Button
            size="sm"
            onclick={() => {
              act().scan(svc.id, null);
            }}>Scan all</Button
          >
        {/if}
      {/snippet}
      {#if svc.libraries.length === 0}
        <Empty text="This service has no libraries." />
      {:else}
        <Rows>
          {#each svc.libraries as lib (lib.id)}
            <li>
              <span class="grow"
                ><strong>{lib.name}</strong>
                <span class="dim">{lib.items} items · scanned {lib.lastScan}</span></span
              >
              {#if lib.state === 'scanning'}
                <span class="dim"><Spinner size={12} /> Scanning…</span>
              {:else}
                <Button
                  size="sm"
                  variant="ghost"
                  onclick={() => {
                    act().scan(svc.id, lib.id);
                  }}>Scan</Button
                >
              {/if}
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>
  {:else if tab === 'Storage'}
    <Card title="Mounts" count={svc.mounts.length}>
      {#snippet actions()}
        <Button size="sm" variant="primary" onclick={() => (mounting = true)}>Mount a share</Button>
      {/snippet}
      {#if svc.mounts.length === 0}
        <Empty text="No shares mounted." />
      {:else}
        <Rows>
          {#each svc.mounts as m (m.shareId)}
            {@const found = shareOf(m.shareId)}
            <li>
              <Icon name={found?.sh.protocol ?? 'nfs'} size={22} label="" />
              <span class="grow">
                <strong>{m.path}</strong>
                <span class="dim">
                  ← {found?.sh.name ?? m.shareId} on
                  {#if found}<a href={systemHref(found.on.id)}>{found.on.name}</a>{/if}
                  · {m.level} level · {m.readOnly ? 'read-only' : 'read-write'}
                </span>
              </span>
              <Button
                size="sm"
                variant="ghost"
                onclick={() => {
                  act().unmount(svc.id, m.shareId);
                }}>Unmount</Button
              >
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>
    <MountShare service={svc} open={mounting} onclose={() => (mounting = false)} />
  {:else if tab === 'Routes'}
    <RoutesCard routes={svc.routes} />
  {:else if tab === 'Connections'}
    <Card title="Connections" count={svc.connections.length}>
      <Rows>
        {#each svc.connections as c (c.role + c.serviceId)}
          {@const other = serviceById(c.serviceId)}
          <li>
            {#if other}<Icon name={other.icon} size={22} label="" />{/if}
            <span class="grow">
              <strong>{c.role}</strong>
              {#if other}<a href={serviceHref(other.id)}>{other.name}</a>{/if}
              <span class="dim">{c.note}</span>
            </span>
            <Badge tone={c.ok ? 'success' : 'error'}>{c.ok ? 'Connected' : 'Broken'}</Badge>
          </li>
        {/each}
      </Rows>
    </Card>
  {:else if tab === 'Logs'}
    <Card title="Logs">
      <ol class="logs" aria-live="polite">
        {#each svc.logs.slice(-20) as line (line.id)}
          <li class={line.level}><span class="dim">{line.at}</span> {line.text}</li>
        {/each}
      </ol>
    </Card>
  {:else if tab === 'Metrics'}
    <Stack>
      <Card title="CPU · last 24 samples">
        <div class="chart">
          <Chart
            label="CPU"
            points={toPoints(svc.metrics.cpu)}
            gaps={[]}
            vmax={100}
            unit="%"
            lastValue={svc.metrics.cpu.at(-1) ?? null}
          />
        </div>
      </Card>
      <Card title="Memory · last 24 samples">
        <div class="chart">
          <Chart
            label="Memory"
            points={toPoints(svc.metrics.mem)}
            gaps={[]}
            vmax={100}
            unit="%"
            lastValue={svc.metrics.mem.at(-1) ?? null}
            color="var(--color-info)"
          />
        </div>
      </Card>
    </Stack>
  {:else if tab === 'Settings'}
    <Card title="Settings">
      <Rows>
        {#each svc.settings as s (s.key)}
          <SettingField
            setting={s}
            onsave={(v: string) => {
              act().saveServiceSetting(svc.id, s.key, v);
            }}
          />
        {/each}
      </Rows>
    </Card>
  {:else}
    <BackupsCard ownerId={svc.id} backups={svc.backups} />
  {/if}
{/if}

<style>
  .logs {
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    overflow-wrap: anywhere;
  }
  .logs li {
    padding: 2px 0;
  }
  .logs .warn {
    color: var(--color-warning);
  }
  .logs .error {
    color: var(--color-error);
  }
  .dim {
    color: var(--color-text-dim);
  }
  .chart {
    max-width: 100%;
    overflow: hidden;
  }
  .meter {
    width: 8rem;
    max-width: 30%;
  }
</style>
