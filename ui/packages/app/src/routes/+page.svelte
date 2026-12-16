<script lang="ts">
  import { Card, Icon } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Tile from '$lib/design/Tile.svelte';
  import TileGrid from '$lib/design/TileGrid.svelte';
  import { currentUser } from '$lib/design/currentUser.svelte';
  import { resolve } from '$app/paths';
  import { serviceHref, systemHref, targetHref } from '$lib/design/links';
  import { actions, design } from '$lib/design/source.svelte';

  const data = $derived(design());
  const me = $derived(currentUser());
  const mine = $derived(data.notifications.filter(n => n.user === me?.id));
  const unread = $derived(mine.filter(n => !n.read).length);
  const myServices = $derived((me ? data.myServices[me.id] : undefined) ?? []);
  const granted = $derived(myServices.filter(s => s.access === 'granted'));
  const streams = $derived(data.services.reduce((n, s) => n + s.streams.length, 0));
  let query = $state('');

  const results = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const media = data.media
      .filter(m => m.title.toLowerCase().includes(q))
      .map(m => ({ id: m.id, label: m.title, sub: m.library, href: resolve('/media') }));
    if (!me?.admin) return media;
    return [
      ...data.systems
        .filter(s => s.name.toLowerCase().includes(q))
        .map(s => ({ id: s.id, label: s.name, sub: s.os, href: systemHref(s.id) })),
      ...data.services
        .filter(s => s.name.toLowerCase().includes(q) || s.app.toLowerCase().includes(q))
        .map(s => ({ id: s.id, label: s.name, sub: s.app, href: serviceHref(s.id) })),
      ...media,
    ];
  });
</script>

<svelte:head><title>Home · orca</title></svelte:head>

<PageHeader title={me ? `Hi, ${me.name}` : 'Home'} />

<label class="search">
  <span class="sr">Search</span>
  <input type="search" placeholder="Search media, services and systems" bind:value={query} />
</label>
{#if query.trim()}
  <Card title="Results" count={results.length}>
    {#if results.length === 0}
      <Empty text="Nothing matches." />
    {:else}
      <Rows>
        {#each results as r (r.id)}
          <li><span class="grow"><a href={r.href}>{r.label}</a> <span class="dim">{r.sub}</span></span></li>
        {/each}
      </Rows>
    {/if}
  </Card>
{/if}

<TileGrid>
  <Tile label="Your services" value={granted.length} sub="ready to use" href={resolve('/requests')} />
  <Tile label="Unread" value={unread} sub="notifications" />
  <Tile label="Playing now" value={streams} sub="streams on the server" href={resolve('/media')} />
  <Tile label="Library" value={data.media.length} sub="titles" href={resolve('/media')} />
  {#if data.home.lights.length > 0}
    <Tile label="Home control" value={data.home.room} sub={`${String(data.home.lights.filter(l => l.on).length)} lights on`} href={resolve('/kiosk')} />
  {/if}
</TileGrid>

<div class="cols">
  <Card title="Notifications" count={unread}>
    {#if mine.length === 0}
      <Empty text="You're all caught up." />
    {:else}
      <Rows>
        {#each mine as n (n.id)}
          <li class:unread={!n.read}>
            <span class="grow">
              {#if n.target}<a href={targetHref(n.target)} onclick={() => { actions().markRead(n.id); }}>{n.title}</a>{:else}<strong>{n.title}</strong>{/if}
              <span class="dim block">{n.body} · {n.at}</span>
            </span>
            {#if !n.read}
              <button type="button" class="read" onclick={() => { actions().markRead(n.id); }}>Mark read</button>
            {/if}
          </li>
        {/each}
      </Rows>
    {/if}
  </Card>

  <Card title="Your services" count={granted.length}>
    {#if granted.length === 0}
      <Empty text="No services yet. Ask for access on Requests." />
    {:else}
      <Rows>
        {#each granted as g (g.serviceId)}
          {@const svc = data.services.find(s => s.id === g.serviceId)}
          {#if svc}
            <li>
              <Icon name={svc.icon} size={22} label="" />
              <span class="grow"><strong>{svc.app}</strong> <span class="dim">{svc.url}</span></span>
            </li>
          {/if}
        {/each}
      </Rows>
    {/if}
  </Card>
</div>

<style>
  .search {
    display: block;
    margin-bottom: var(--space-4);
  }
  .search input {
    width: 100%;
    box-sizing: border-box;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: var(--space-4);
    align-items: start;
    margin-top: var(--space-4);
  }
  .block {
    display: block;
  }
  .unread :global(a),
  .unread strong {
    font-weight: var(--weight-bold);
  }
  .read {
    border: 0;
    background: none;
    color: var(--color-accent);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }
</style>
