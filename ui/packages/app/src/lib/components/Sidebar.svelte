<script module lang="ts">
  // Survives remounts so scroll position is restored across navigations.
  let cachedScroll = 0;
</script>

<script lang="ts">
  import { NavList } from '@peacock/ui-kit';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { onMount } from 'svelte';
  import { getSidebarOpen, isMobileViewport, closeSidebar } from '$lib/stores/sidebar.svelte';
  import { shell } from '$lib/nav';
  import { navigation, resourceHref } from '$lib/views/links';
  import { viewsDocument } from '$lib/views/store.svelte';

  const open = $derived(getSidebarOpen());
  const mobile = $derived(isMobileViewport());
  const views = $derived(viewsDocument());
  const groups = $derived(views ? navigation(views) : []);
  const resource = $derived(page.params.resource);
  const current = $derived(resource === undefined ? undefined : resourceHref(resource));
  const text = $derived(shell().text());

  let asideEl: HTMLElement | null = $state(null);

  function onScroll(e: Event) {
    cachedScroll = (e.currentTarget as HTMLElement).scrollTop;
  }

  // Restore after SvelteKit's own scroll-restoration has run. The double
  // requestAnimationFrame waits past the paint where SvelteKit may have
  // reset scroll positions during route transitions.
  function restore() {
    if (!asideEl) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (asideEl && asideEl.scrollTop !== cachedScroll) {
          asideEl.scrollTop = cachedScroll;
        }
      });
    });
  }

  onMount(() => {
    restore();
  });

  afterNavigate(() => {
    restore();
  });

  function handleNav() {
    // Capture scroll before SvelteKit takes over the navigation, in case the
    // user clicked without scrolling first (cachedScroll might be stale).
    if (asideEl) cachedScroll = asideEl.scrollTop;
    if (mobile) closeSidebar();
  }
</script>

{#if open && mobile}
  <button
    class="scrim"
    aria-label={text.closeNav}
    onclick={() => {
      closeSidebar();
    }}
  ></button>
{/if}

<aside class="sidebar" aria-hidden={!open} inert={!open} bind:this={asideEl} onscroll={onScroll}>
  <NavList {groups} {current} ariaLabel={text.navigation} onnavigate={handleNav} />
</aside>

<style>
  /*
   * Sidebar visibility is CSS-driven so the first paint (pre-hydration)
   * already matches the viewport — no JS flash, no "appears then slides out".
   *
   * Rules:
   *  - Default: viewport breakpoint decides (mobile = hidden, desktop = shown).
   *  - User pin: `[data-sidebar=open|closed]` on <html> overrides the default.
   *  - The Svelte component still tracks logical state for the toggle button,
   *    scrim rendering, and click-to-close-on-mobile — but visibility itself
   *    is pure CSS.
   */
  .sidebar {
    background: var(--color-surface);
    border-right: 1px solid var(--color-border);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    /* Native thin scrollbar themed off the active palette. Firefox uses the
       standardised properties; WebKit/Blink gets the pseudo-element rules. */
    scrollbar-width: thin;
    scrollbar-color: var(--color-border) transparent;
  }
  .sidebar::-webkit-scrollbar {
    width: 8px;
  }
  .sidebar::-webkit-scrollbar-track {
    background: transparent;
  }
  .sidebar::-webkit-scrollbar-thumb {
    background: var(--color-border);
    border-radius: 4px;
  }
  .sidebar::-webkit-scrollbar-thumb:hover {
    background: var(--color-text-dim);
  }
  /* Suppress transitions on the very first paint so SSR→hydration doesn't
     animate. The .no-transitions class on <html> is removed in onMount. */
  :global(html:not(.no-transitions)) .sidebar {
    transition:
      transform 0.18s ease,
      width 0.18s ease;
  }

  /* Mobile drawer (default): hidden off-screen */
  .sidebar {
    position: fixed;
    inset: var(--nav-height) auto 0 0;
    z-index: var(--z-popover);
    box-shadow: var(--shadow-lg);
    width: min(var(--sidebar-width), 85vw);
    padding-bottom: env(safe-area-inset-bottom);
    transform: translateX(-100%);
  }

  /* Desktop default: laid out as a flex column inline with content */
  @media (min-width: 1024px) {
    .sidebar {
      position: static;
      inset: auto;
      z-index: auto;
      box-shadow: none;
      transform: translateX(0);
      flex-shrink: 0;
    }
  }

  /* User explicitly pinned closed: hide on every viewport */
  :global(html[data-sidebar='closed']) .sidebar {
    transform: translateX(-100%);
    width: 0;
    border-right: none;
    overflow: hidden;
  }
  @media (min-width: 1024px) {
    :global(html[data-sidebar='closed']) .sidebar {
      transform: none;
    }
  }

  /* User explicitly pinned open: show on every viewport.
     On mobile it floats as a drawer (default positioning); on desktop it
     inlines normally (the desktop @media block above already did that). */
  :global(html[data-sidebar='open']) .sidebar {
    transform: translateX(0);
    width: min(var(--sidebar-width), 85vw);
    border-right: 1px solid var(--color-border);
    overflow-y: auto;
  }

  .scrim {
    position: fixed;
    inset: var(--nav-height) 0 0 0;
    background: var(--color-scrim);
    z-index: calc(var(--z-popover) - 1);
    border: none;
    cursor: pointer;
    padding: 0;
  }
</style>
