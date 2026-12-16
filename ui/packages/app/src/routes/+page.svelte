<script lang="ts">
  import { Card, Icon } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Tile from '$lib/design/Tile.svelte';
  import TileGrid from '$lib/design/TileGrid.svelte';
  import { currentUser } from '$lib/design/currentUser.svelte';
  import { resolve } from '$app/paths';
  import { targetHref } from '$lib/design/links';
  import { actions, design } from '$lib/design/source.svelte';

  const data = $derived(design());
  const me = $derived(currentUser());
  const mine = $derived(data.notifications.filter(n => n.user === me?.id));
  const unread = $derived(mine.filter(n => !n.read).length);
  const myServices = $derived((me ? data.myServices[me.id] : undefined) ?? []);
  const granted = $derived(myServices.filter(s => s.access === 'granted'));
  const streams = $derived(data.services.reduce((n, s) => n + s.streams.length, 0));
</script>

<svelte:head><title>Home · orca</title></svelte:head>

<PageHeader title={me ? `Hi, ${me.name}` : 'Home'} />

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
