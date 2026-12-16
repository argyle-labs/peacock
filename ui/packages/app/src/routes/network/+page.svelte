<script lang="ts">
  import { slide } from 'svelte/transition';
  import { Card, Icon } from '@peacock/ui-kit';
  import AdminOnly from '$lib/design/AdminOnly.svelte';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import StatusBadge from '$lib/design/StatusBadge.svelte';
  import { design } from '$lib/design/source.svelte';
  import { serviceHref, systemHref } from '$lib/design/links';
  import type { NodeKind } from '$lib/design/types';

  const data = $derived(design());
  const GROUPS: { title: string; kinds: NodeKind[] }[] = [
    { title: 'Network', kinds: ['gateway', 'switch'] },
    { title: 'Systems', kinds: ['host', 'device'] },
    { title: 'Guests', kinds: ['vm', 'lxc'] },
  ];
  const groups = $derived([
    ...GROUPS.map(g => ({
      title: g.title,
      rows: data.systems
        .filter(s => g.kinds.includes(s.kind))
        .map(s => ({
          id: s.id,
          name: s.name,
          icon: s.icon,
          sub: `${s.os} · ${s.address}`,
          status: s.status,
          href: systemHref(s.id),
        })),
    })),
    {
      title: 'Services',
      rows: data.services.map(s => ({
        id: s.id,
        name: s.name,
        icon: s.icon,
        sub: `${s.app} · ${s.url}`,
        status: s.status,
        href: serviceHref(s.id),
      })),
    },
  ]);
  let closed = $state<Record<string, boolean>>({});
</script>

<svelte:head><title>Network · orca</title></svelte:head>

<AdminOnly>
  <PageHeader title="Network" sub="Every system and service, grouped." />

  {#if data.systems.length === 0}
    <Empty text="No systems reported yet." />
  {/if}

  {#each groups as group (group.title)}
    {#if group.rows.length > 0}
      <section class="group">
        <button
          type="button"
          class="toggle"
          aria-expanded={!closed[group.title]}
          onclick={() => (closed[group.title] = !closed[group.title])}
        >
          <span class="chev" class:open={!closed[group.title]}>›</span>
          {group.title}
          <span class="n">{group.rows.length}</span>
        </button>
        {#if !closed[group.title]}
          <div transition:slide={{ duration: 160 }}>
            <Card>
              <ul>
                {#each group.rows as row (row.id)}
                  <li>
                    <a href={row.href}>
                      <Icon name={row.icon} size={22} label="" />
                      <span class="text"
                        ><span class="name">{row.name}</span><span class="sub">{row.sub}</span></span
                      >
                      <StatusBadge status={row.status} />
                    </a>
                  </li>
                {/each}
              </ul>
            </Card>
          </div>
        {/if}
      </section>
    {/if}
  {/each}
</AdminOnly>

<style>
  .group {
    margin-bottom: var(--space-4);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
    border: 0;
    background: none;
    padding: 0;
    color: var(--color-text);
    font: inherit;
    font-weight: var(--weight-semibold);
    cursor: pointer;
  }
  .chev {
    display: inline-block;
    transition: transform var(--transition-fast);
  }
  .chev.open {
    transform: rotate(90deg);
  }
  .n {
    color: var(--color-text-dim);
    font-weight: var(--weight-normal);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li + li {
    border-top: 1px solid var(--color-border);
  }
  a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    color: var(--color-text);
    text-decoration: none;
    min-width: 0;
  }
  a:hover .name {
    color: var(--color-accent);
  }
  .text {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  }
  .name {
    font-weight: var(--weight-medium);
  }
  .sub {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
