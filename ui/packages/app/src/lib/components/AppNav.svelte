<script lang="ts">
  import { resolve } from '$app/paths';
  import { tick } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { SearchIcon, Tooltip } from '@peacock/ui-kit';
  import type { MeOk } from '$lib/client/types.gen';
  import { isCurrent, navItems, splitTabs, type NavItem } from '$lib/nav';
  import { isSidebarCollapsed, setSidebarCollapsed } from '$lib/stores/sidebar.svelte';
  import { closeOverlays, overlayGeneration } from '$lib/stores/overlays.svelte';
  import { paletteLoader } from '$lib/stores/paletteLoader.svelte';
  import { motionMs } from '$lib/utils/motion';
  import NavIcon from '$lib/components/NavIcon.svelte';

  interface Props {
    user: MeOk;
    pathname: string;
  }
  let { user, pathname }: Props = $props();

  const items = $derived(navItems(user.role));
  const tabbar = $derived(splitTabs(items));
  const moreCurrent = $derived(tabbar.more.some(i => isCurrent(i, pathname)));
  const collapsed = $derived(isSidebarCollapsed());
  let narrow = $state(false);
  let moreOpen = $state(false);
  let moreButton: HTMLButtonElement | undefined = $state();
  let moreSheet: HTMLElement | undefined = $state();
  let openedAt = '';
  const rail = $derived(narrow || collapsed);

  $effect(() => {
    const query = matchMedia('(max-width: 1099px)');
    narrow = query.matches;
    const onChange = (e: MediaQueryListEvent) => (narrow = e.matches);
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  });

  $effect(() => {
    if (moreOpen && pathname !== openedAt) moreOpen = false;
  });

  let seenGeneration = overlayGeneration();
  $effect(() => {
    const now = overlayGeneration();
    if (now !== seenGeneration) {
      seenGeneration = now;
      moreOpen = false;
    }
  });

  function switchTab() {
    closeOverlays();
  }

  function openSearch() {
    closeOverlays();
    void paletteLoader.open();
  }

  function moreLinks(): HTMLElement[] {
    return moreSheet ? [...moreSheet.querySelectorAll<HTMLElement>('a')] : [];
  }

  async function openMore() {
    openedAt = pathname;
    moreOpen = true;
    await tick();
    moreLinks()[0]?.focus();
  }

  function toggleMore() {
    if (moreOpen) closeMore();
    else {
      closeOverlays();
      seenGeneration = overlayGeneration();
      void openMore();
    }
  }

  function closeMore() {
    moreOpen = false;
    moreButton?.focus();
  }

  function onSheetKey(e: KeyboardEvent) {
    const links = moreLinks();
    const at = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMore();
    } else if (e.key === 'Tab') {
      const edge = e.shiftKey ? 0 : links.length - 1;
      if (at === edge) {
        e.preventDefault();
        links[e.shiftKey ? links.length - 1 : 0]?.focus();
      }
    }
  }
</script>

{#snippet sideLink(item: NavItem)}
  <a
    class="side-link"
    href={resolve(item.href)}
    aria-current={isCurrent(item, pathname) ? 'page' : undefined}
    aria-label={rail ? item.label : undefined}
  >
    <NavIcon d={item.icon} />
    <span class="side-label">{item.label}</span>
  </a>
{/snippet}

<aside class="sidebar" class:rail>
  <nav class="side-links" aria-label="Main">
    {#each items as item (item.href)}
      {#if rail}
        <Tooltip text={item.label} placement="right">{@render sideLink(item)}</Tooltip>
      {:else}
        {@render sideLink(item)}
      {/if}
    {/each}
  </nav>
  {#if !narrow}
    <Tooltip text={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
      <button
        type="button"
        class="collapse"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        onclick={() => {
          setSidebarCollapsed(!collapsed);
        }}
      >
        <NavIcon d={collapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} size={18} />
      </button>
    </Tooltip>
  {/if}
</aside>

{#if moreOpen}
  <div
    class="more-scrim"
    role="presentation"
    transition:fade={{ duration: motionMs(150) }}
    onclick={() => (moreOpen = false)}
  ></div>
  <div
    transition:fly={{ y: 24, duration: motionMs(200) }}
    bind:this={moreSheet}
    id="more-sheet"
    class="more-sheet"
    role="dialog"
    aria-label="More pages"
    tabindex="-1"
    onkeydown={onSheetKey}
  >
    <nav class="more-links" aria-label="More">
      {#each tabbar.more as item (item.href)}
        <a
          class="more-link"
          href={resolve(item.href)}
          aria-current={isCurrent(item, pathname) ? 'page' : undefined}
        >
          <NavIcon d={item.icon} />
          {item.label}
        </a>
      {/each}
    </nav>
  </div>
{/if}
<div class="dock">
<button type="button" class="dock-search" aria-label="Search" onclick={openSearch}>
  <SearchIcon size={16} />
  <span>Search</span>
</button>
<nav class="tabbar" aria-label="Tabs">
  {#each tabbar.tabs as item (item.href)}
    <a
      class="tab"
      href={resolve(item.href)}
      aria-current={isCurrent(item, pathname) ? 'page' : undefined}
      onclick={switchTab}
    >
      <NavIcon d={item.icon} size={22} />
      {item.label}
    </a>
  {/each}
  {#if tabbar.more.length > 0}
    <button
      bind:this={moreButton}
      type="button"
      class="tab"
      class:current={moreCurrent}
      aria-expanded={moreOpen}
      aria-controls="more-sheet"
      onclick={toggleMore}
    >
      <NavIcon d="M5 12h.01M12 12h.01M19 12h.01" size={22} />
      More
    </button>
  {/if}
</nav>
</div>

<style>
  .sidebar {
    position: sticky;
    top: var(--nav-height);
    z-index: calc(var(--z-nav) - 1);
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: 216px;
    height: calc(100vh - var(--nav-height));
    padding: var(--space-4) var(--space-3);
    transition: width 200ms ease;
  }
  .sidebar.rail {
    width: 68px;
  }
  .side-links {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-1);
  }
  .side-links :global(.tooltip-anchor) {
    display: flex;
  }
  .side-link {
    display: flex;
    width: 100%;
    align-items: center;
    gap: var(--space-3);
    height: 40px;
    padding: 0 10px;
    overflow: hidden;
    border-radius: var(--radius-md);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
    white-space: nowrap;
    text-decoration: none;
  }
  .side-link :global(svg) {
    flex-shrink: 0;
  }
  .side-link:hover {
    background: var(--color-accent-soft);
    color: var(--color-text);
    text-decoration: none;
  }
  .side-link:focus-visible,
  .collapse:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .side-link[aria-current='page'] {
    background: var(--color-accent-soft);
    color: var(--color-accent-dim);
    box-shadow: inset 3px 0 0 var(--color-accent);
  }
  .rail .side-label {
    display: none;
  }
  .collapse {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    margin-left: 2px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-dim);
  }
  .collapse:hover {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .dock,
  .more-sheet,
  .more-scrim {
    display: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .sidebar {
      transition: none;
    }
  }

  @media (max-width: 767px) {
    .sidebar {
      display: none;
    }
    .dock {
      position: fixed;
      inset: auto 0 0 0;
      z-index: var(--z-nav);
      display: flex;
      flex-direction: column;
      height: var(--tabbar-height);
      padding: var(--space-2) var(--space-3) 0;
      background: var(--color-bg);
      box-shadow: 0 -1px 0 var(--color-border);
    }
    .dock-search {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: 40px;
      padding: 0 var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill);
      background: var(--color-surface);
      color: var(--color-text-dim);
      font: inherit;
      font-size: var(--text-sm);
    }
    .tabbar {
      display: flex;
      flex: 1;
      justify-content: space-around;
      padding-top: var(--space-2);
    }
    .tab {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      min-width: 0;
      padding: var(--space-1) 0;
      background: none;
      border: 0;
      font: inherit;
      font-size: 11px;
      font-weight: var(--weight-semibold);
      color: var(--color-text-dim);
      text-decoration: none;
      white-space: nowrap;
    }
    .tab[aria-current='page'],
    .tab.current {
      color: var(--color-accent-dim);
    }
    .more-scrim {
      position: fixed;
      inset: var(--nav-height) 0 0 0;
      z-index: var(--z-nav);
      display: block;
      background: var(--color-scrim);
    }
    .more-sheet {
      position: fixed;
      inset: auto var(--space-3) calc(var(--tabbar-height) + var(--space-2)) var(--space-3);
      z-index: var(--z-popover);
      display: flex;
      flex-direction: column;
      padding: var(--space-2);
      background: var(--color-surface);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
    }
    .more-links {
      display: flex;
      flex-direction: column;
    }
    .more-link {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      color: var(--color-text);
      font-weight: var(--weight-semibold);
      text-decoration: none;
    }
    .more-link[aria-current='page'] {
      background: var(--color-accent-soft);
      color: var(--color-accent-dim);
    }
  }
</style>
