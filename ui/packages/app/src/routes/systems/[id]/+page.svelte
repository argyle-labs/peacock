<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { Badge, Card, Icon, ProgressBar, SegmentedControl } from '@peacock/ui-kit';
  import BackupsCard from '$lib/design/BackupsCard.svelte';
  import Breadcrumb from '$lib/design/Breadcrumb.svelte';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import RoutesCard from '$lib/design/RoutesCard.svelte';
  import SettingField from '$lib/design/SettingField.svelte';
  import Stack from '$lib/design/Stack.svelte';
  import StatusBadge from '$lib/design/StatusBadge.svelte';
  import Tabs from '$lib/design/Tabs.svelte';
  import Tile from '$lib/design/Tile.svelte';
  import TileGrid from '$lib/design/TileGrid.svelte';
  import TreeNode from '$lib/design/TreeNode.svelte';
  import UpdatesCard from '$lib/design/UpdatesCard.svelte';
  import { serviceHref, systemHref } from '$lib/design/links';
  import { actions as act, design, systemById } from '$lib/design/source.svelte';
  import { childrenOf } from '$lib/design/tree';
  import type { Channel, System } from '$lib/design/types';

  const TABS = [
    'Overview',
    'Guests',
    'Routes',
    'Storage',
    'Plugins',
    'Backups',
    'Settings',
    'History',
  ] as const;
  type Tab = (typeof TABS)[number];

  const CHANNELS: { label: string; value: Channel }[] = [
    { label: 'Stable', value: 'stable' },
    { label: 'Beta', value: 'beta' },
    { label: 'Nightly', value: 'nightly' },
  ];

  let tab = $state<Tab>('Overview');
  const id = $derived(page.params.id ?? '');
  const data = $derived(design());
  const sys = $derived(systemById(id));
  const kids = $derived(childrenOf(data.systems, data.services, id));
  const guests = $derived(data.systems.filter(s => s.parent === id));
  const ancestors = $derived.by(() => {
    const out: System[] = [];
    let at = sys?.parent ? systemById(sys.parent) : undefined;
    while (at) {
      out.unshift(at);
      at = at.parent ? systemById(at.parent) : undefined;
    }
    return out;
  });
  const running = $derived(
    kids.filter(k => (k.type === 'service' ? k.item.running : k.item.status !== 'Idle')).length,
  );
  const failedBackups = $derived(sys?.backups.filter(b => b.status === 'Failed').length ?? 0);
</script>

<svelte:head><title>{sys?.name ?? 'System'} · orca</title></svelte:head>

{#if !sys}
  <Empty text="This system isn't known to orca." />
{:else}
  <Breadcrumb
    crumbs={[
      { label: 'Network', target: { kind: 'page', path: '/network' } as const },
      ...ancestors.map(a => ({ label: a.name, target: { kind: 'system', id: a.id } as const })),
      { label: sys.name },
    ]}
  />
  <PageHeader
    title={sys.name}
    icon={sys.icon}
    status={sys.status}
    sub={`${sys.os} · ${sys.uptime} · ${sys.fqdn}`}
  >
    {#snippet actions()}
      <a class="deploy" href={resolve('/services/new')}>Deploy here</a>
    {/snippet}
  </PageHeader>
  <Tabs tabs={TABS} value={tab} onchange={(t: Tab) => (tab = t)} label="System sections" />

  {#if tab === 'Overview'}
    <Stack>
      <TileGrid>
        <Tile
          label="Guests & services"
          value={kids.length}
          sub={`${String(running)} running`}
          status={running === kids.length ? 'Healthy' : 'Warning'}
        />
        {#if sys.usage}
          <Tile label="CPU" value={`${String(sys.usage.cpu)}%`} sub={sys.cpuModel} />
          <Tile
            label="Memory"
            value={`${String(sys.usage.mem)}%`}
            sub={`of ${String(sys.memGb)} GB`}
          />
          <Tile
            label="Disk"
            value={`${String(sys.usage.disk)}%`}
            sub={`${String(sys.disks.length)} disks`}
            status={sys.usage.disk >= 90 ? 'Warning' : 'Healthy'}
          />
        {:else}
          <Tile
            label="Usage"
            value="—"
            sub="orca doesn't report CPU, memory or disk yet"
            status="Idle"
          />
        {/if}
        {#if sys.backups.length > 0}
          <Tile
            label="Backups"
            value={sys.backups.length}
            sub={failedBackups ? `${String(failedBackups)} failed` : 'all passing'}
            status={failedBackups ? 'Failed' : 'Healthy'}
          />
        {:else}
          <Tile
            label="Backups"
            value="—"
            sub="orca doesn't report backup schedules yet"
            status="Idle"
          />
        {/if}
      </TileGrid>
      <UpdatesCard ownerId={sys.id} updates={sys.updates} />
      <Card title={`Running on ${sys.name}`} count={kids.length}>
        {#if kids.length === 0}
          <Empty text="Nothing runs here." />
        {:else}
          <ul class="tree">
            {#each kids as node (node.item.id)}<TreeNode {node} />{/each}
          </ul>
        {/if}
      </Card>
    </Stack>
  {:else if tab === 'Guests'}
    <Card title="Guests" count={guests.length}>
      {#if guests.length === 0}
        <Empty text="No guests on this system." />
      {:else}
        <Rows>
          {#each guests as g (g.id)}
            <li>
              <Icon name={g.icon} size={22} label="" />
              <span class="grow"
                ><a href={systemHref(g.id)}>{g.name}</a> <span class="dim">{g.os}</span></span
              >
              <StatusBadge status={g.status} />
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>
  {:else if tab === 'Routes'}
    <RoutesCard routes={sys.routes} />
  {:else if tab === 'Storage'}
    <Stack>
      <Card title="Disks" count={sys.disks.length}>
        <Rows>
          {#each sys.disks as d (d.name)}
            <li>
              <span class="grow"><strong>{d.name}</strong> <span class="dim">{d.model}</span></span>
              <span class="meter"><ProgressBar value={d.usedPct} /></span>
              <span class="dim">{d.usedPct}%</span>
              <StatusBadge status={d.status} />
            </li>
          {/each}
        </Rows>
      </Card>
      <Card title="Network shares" count={sys.shares.length}>
        {#if sys.shares.length === 0}
          <Empty text="This system shares nothing." />
        {:else}
          <Rows>
            {#each sys.shares as sh (sh.id)}
              <li>
                <Icon name={sh.protocol} size={22} label={sh.protocol.toUpperCase()} />
                <span class="grow">
                  <strong>{sh.name}</strong>
                  <span class="dim">{sh.protocol.toUpperCase()} · {sh.path}</span>
                  <span class="tags">
                    {#each sh.tags as tag (tag)}
                      {@const svc = data.services.find(s => s.name === tag)}
                      {@const target = data.systems.find(s => s.name === tag)}
                      <a
                        href={svc
                          ? serviceHref(svc.id)
                          : target
                            ? systemHref(target.id)
                            : undefined}><Badge tone="info">{tag}</Badge></a
                      >
                    {:else}
                      <span class="dim">Not mounted anywhere</span>
                    {/each}
                  </span>
                </span>
                <span class="meter"><ProgressBar value={sh.usedPct} /></span>
              </li>
            {/each}
          </Rows>
        {/if}
      </Card>
    </Stack>
  {:else if tab === 'Plugins'}
    <Card title="Plugins" count={sys.plugins.length}>
      {#if sys.plugins.length === 0}
        <Empty text="No plugins on this system." />
      {:else}
        <Rows>
          {#each sys.plugins as p (p.id)}
            <li>
              <Icon name={p.icon} size={22} label="" />
              <span class="grow"
                ><strong>{p.name}</strong> <span class="dim">{p.version}</span></span
              >
              <SegmentedControl
                items={CHANNELS}
                value={p.channel}
                ariaLabel={`${p.name} channel`}
                onchange={(c: Channel) => {
                  act().setChannel(sys.id, p.id, c);
                }}
              />
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>
  {:else if tab === 'Backups'}
    <BackupsCard ownerId={sys.id} backups={sys.backups} />
  {:else if tab === 'Settings'}
    <Card title="Settings">
      <Rows>
        {#each sys.settings as s (s.key)}
          <SettingField
            setting={s}
            onsave={(v: string) => {
              act().saveSetting(sys.id, s.key, v);
            }}
          />
        {/each}
      </Rows>
    </Card>
  {:else}
    <Card title="History">
      <Rows>
        {#each sys.history as h, i (i)}
          <li>
            <span class="dim when">{h.at}</span>
            <span class="grow">{h.text}</span>
            <StatusBadge status={h.status} />
          </li>
        {/each}
      </Rows>
    </Card>
  {/if}
{/if}

<style>
  .deploy {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    background: var(--color-accent);
    color: var(--color-on-accent);
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
    text-decoration: none;
  }
  .tree {
    margin: 0;
    padding: 0;
  }
  .meter {
    width: 8rem;
    max-width: 30%;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-1);
  }
  .tags a {
    text-decoration: none;
  }
  .when {
    flex: 0 0 8rem;
  }
</style>
