<script lang="ts">
  import { asset, resolve } from '$app/paths';
  import { Icon } from '@peacock/ui-kit';
  import type { MeOk } from '$lib/client/types.gen';
  import { isAdmin, isCurrent, navFor, type NavArea } from '$lib/nav';
  import PrivacyToggle from '$lib/components/PrivacyToggle.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import UserMenu from '$lib/components/UserMenu.svelte';

  interface Props {
    user: MeOk | null;
    area: NavArea;
    pathname: string;
  }
  let { user, area, pathname }: Props = $props();

  const items = $derived(navFor(area));
  const admin = $derived(user !== null && isAdmin(user.role));
</script>

<header class="topbar">
  <a class="brand" href={resolve('/')} aria-label="peacock">
    <Icon src={asset('/favicon.svg')} size={28} />
    <span class="brand-name">peacock</span>
  </a>

  {#if user}
    <nav class="links" aria-label={area === 'admin' ? 'Admin' : 'Main'}>
      {#each items as item (item.href)}
        <a
          class="link"
          href={resolve(item.href)}
          aria-current={isCurrent(item, pathname) ? 'page' : undefined}
        >
          {item.label}
        </a>
      {/each}
    </nav>
  {/if}

  <div class="actions">
    {#if user && area === 'admin'}
      <PrivacyToggle />
      <a class="home" href={resolve('/')}><span aria-hidden="true">⌂</span> Home</a>
    {:else if admin}
      <a class="admin" href={resolve('/dashboard')}>Admin <span aria-hidden="true">›</span></a>
    {/if}
    <ThemeToggle />
    {#if user}<UserMenu {user} />{/if}
  </div>
</header>

{#if user}
  <nav class="tabbar" aria-label={area === 'admin' ? 'Admin tabs' : 'Main tabs'}>
    {#each items as item (item.href)}
      <a
        class="tab"
        href={resolve(item.href)}
        aria-current={isCurrent(item, pathname) ? 'page' : undefined}
      >
        <span class="glyph" aria-hidden="true">{item.glyph}</span>
        {item.short}
      </a>
    {/each}
  </nav>
{/if}

<style>
  .topbar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--nav-height);
    padding: var(--space-2) var(--space-10);
    flex-shrink: 0;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    margin-right: var(--space-3);
    font-weight: var(--weight-heavy);
    color: var(--color-accent);
    text-decoration: none;
  }
  .links {
    display: flex;
    gap: 6px;
  }
  .link,
  .home,
  .admin {
    padding: 7px 14px;
    border-radius: var(--radius-md);
    font-size: 0.875rem;
    font-weight: var(--weight-bold);
    text-decoration: none;
    white-space: nowrap;
    background: var(--color-accent-soft);
    color: var(--color-accent-dim);
  }
  .link[aria-current='page'] {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
  :global([data-look='media']) .link {
    background: transparent;
    color: var(--color-text-muted);
  }
  :global([data-look='media']) .link[aria-current='page'] {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .admin {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
  }
  .tabbar {
    display: none;
  }

  @media (max-width: 767px) {
    .topbar {
      padding: var(--space-2) var(--space-4);
    }
    .links,
    .brand-name {
      display: none;
    }
    .tabbar {
      position: fixed;
      inset: auto 0 0 0;
      z-index: var(--z-nav);
      display: flex;
      justify-content: space-around;
      align-items: flex-start;
      height: var(--tabbar-height);
      padding-top: 10px;
      background: var(--nav-bg);
      box-shadow: 0 -1px 0 var(--color-border);
    }
    .tab {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 11px;
      font-weight: var(--weight-heavy);
      color: var(--color-text-faint);
      text-decoration: none;
    }
    .tab[aria-current='page'] {
      color: var(--color-accent);
    }
    .glyph {
      font-size: 1.25rem;
      line-height: 1;
    }
  }
</style>
