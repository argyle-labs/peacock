<script lang="ts">
  import { Badge, Button, Card, Icon, SegmentedControl, ToggleSwitch } from '@peacock/ui-kit';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Tabs from '$lib/design/Tabs.svelte';
  import { systemHref } from '$lib/design/links';
  import { actions as act, design, systemById } from '$lib/design/source.svelte';
  import type { Channel } from '$lib/design/types';

  const TABS = ['Installed', 'Discover', 'Sources'] as const;
  type Tab = (typeof TABS)[number];
  const CHANNELS: { label: string; value: Channel }[] = [
    { label: 'Stable', value: 'stable' },
    { label: 'Beta', value: 'beta' },
    { label: 'Nightly', value: 'nightly' },
  ];

  let tab = $state<Tab>('Installed');
  let policy = $state(false);
  let installing = $state<string | null>(null);
  let installOn = $state('');

  const data = $derived(design());
  const installed = $derived(data.systems.flatMap(sys => sys.plugins.map(p => ({ sys, p }))));
  const updates = $derived(installed.filter(x => x.p.update !== null).length);
  const hosts = $derived(data.systems.filter(s => s.kind !== 'switch'));

  function install(id: string) {
    if (!installOn) return;
    act().installPlugin(id, installOn);
    installing = null;
  }
</script>

<svelte:head><title>Plugins · orca</title></svelte:head>

<PageHeader
  title="Plugins"
  sub={`${String(installed.length)} installed · ${String(updates)} updates`}
/>
<Tabs tabs={TABS} value={tab} onchange={(t: Tab) => (tab = t)} label="Plugin sections" />

{#if tab === 'Installed'}
  {#if policy}
    <Card title="Update policy">
      {#snippet actions()}<Button size="sm" variant="ghost" onclick={() => (policy = false)}
          >Back to installed</Button
        >{/snippet}
      <Rows>
        {#each installed as { sys, p } (`${sys.id}-${p.id}`)}
          <li>
            <Icon name={p.icon} size={20} label="" />
            <span class="grow"
              ><strong>{p.name}</strong> <span class="dim">on {sys.name}</span></span
            >
            <SegmentedControl
              items={CHANNELS}
              value={p.channel}
              ariaLabel={`${p.name} on ${sys.name} channel`}
              onchange={(c: Channel) => {
                act().setChannel(sys.id, p.id, c);
              }}
            />
          </li>
        {/each}
      </Rows>
    </Card>
  {:else}
    <Card title="Installed" count={installed.length}>
      {#snippet actions()}<Button size="sm" variant="ghost" onclick={() => (policy = true)}
          >Update policy…</Button
        >{/snippet}
      <Rows>
        {#each installed as { sys, p } (`${sys.id}-${p.id}`)}
          <li>
            <Icon name={p.icon} size={22} label="" />
            <span class="grow">
              <strong>{p.name}</strong>
              <span class="dim"
                >{p.version} · {p.tools} tools · on
                <a href={systemHref(sys.id)}>{sys.name}</a></span
              >
              {#if !p.loaded}<span class="dim block">Failed: {p.reason}</span>{/if}
            </span>
            <Badge tone={p.loaded ? 'success' : 'error'}>{p.loaded ? 'Loaded' : 'Failed'}</Badge>
            {#if p.update}
              <Button
                size="sm"
                variant="primary"
                onclick={() => {
                  act().approvePluginUpdate(sys.id, p.id);
                }}>Approve {p.update}</Button
              >
            {/if}
          </li>
        {/each}
      </Rows>
    </Card>
  {/if}
{:else if tab === 'Discover'}
  <div class="grid">
    {#each data.catalog as c (c.id)}
      <Card>
        <div class="plugin">
          <Icon name={c.icon} size={32} label="" />
          <div class="grow">
            <strong>{c.name}</strong>
            {#if c.unsigned}<Badge tone="warning">Unsigned</Badge>{/if}
            <p class="dim">{c.summary} · {c.source}</p>
            {#if c.installedOn.length > 0}
              <p class="dim">
                Installed on {c.installedOn.map(id => systemById(id)?.name ?? id).join(', ')}
              </p>
            {/if}
          </div>
        </div>
        {#if installing === c.id}
          <label class="pick">
            Install on
            <select bind:value={installOn}>
              <option value="" disabled>Choose a system…</option>
              {#each hosts as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
            </select>
          </label>
          <div class="row">
            <Button size="sm" variant="ghost" onclick={() => (installing = null)}>Cancel</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!installOn}
              onclick={() => {
                install(c.id);
              }}>Install</Button
            >
          </div>
        {:else}
          <div class="row">
            <Button
              size="sm"
              onclick={() => {
                installing = c.id;
                installOn = '';
              }}>Install…</Button
            >
          </div>
        {/if}
      </Card>
    {/each}
  </div>
{:else}
  <Card title="Sources" count={data.sources.length}>
    <Rows>
      {#each data.sources as src (src.id)}
        <li>
          <span class="grow"
            ><strong>{src.name}</strong>
            <span class="dim">{src.url} · {src.plugins} plugins</span></span
          >
          <span class="dim">Trusted</span>
          <ToggleSwitch
            checked={src.trusted}
            ariaLabel={`Trust ${src.name}`}
            onchange={() => {
              act().setSourceTrusted(src.id, !src.trusted);
            }}
          />
        </li>
      {/each}
    </Rows>
  </Card>
{/if}

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    gap: var(--space-4);
  }
  .plugin {
    display: flex;
    gap: var(--space-3);
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  .dim {
    margin: var(--space-1) 0 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .block {
    display: block;
  }
  .row {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .pick {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-top: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  select {
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
</style>
