<script lang="ts">
  import '@peacock/ui-kit/tokens.css';
  import '$lib/clientConfig';
  import { focusableWhenScrolling } from '@peacock/ui-kit';
  import { onMount, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { serverHealth } from '$lib/stores/serverHealth';
  import {
    toggleSidebar,
    closeSidebar,
    getSidebarOpen,
    isMobileViewport,
    initSidebarMediaListener,
  } from '$lib/stores/sidebar.svelte';
  import { watchSystemMode } from '$lib/stores/theme.svelte';
  import { sessionSnapshot, refreshSession } from '$lib/stores/session.svelte';
  import { applyAuthRedirect } from '$lib/stores/authRedirect.svelte';
  import { applyThemeToDocument } from '$lib/stores/themeApply.svelte';
  import { forgetViews, loadViews } from '$lib/views/store.svelte';
  import { paletteLoader } from '$lib/stores/paletteLoader.svelte';
  import Notification from '$lib/components/Notification.svelte';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import AppTopbar from '$lib/components/AppTopbar.svelte';
  import ServerHealthBanner from '$lib/components/ServerHealthBanner.svelte';
  import CommandPaletteHost from '$lib/components/CommandPaletteHost.svelte';

  let { children }: { children: Snippet } = $props();

  const session = $derived(sessionSnapshot());

  $effect(() => {
    applyAuthRedirect(page.url.pathname);
  });

  // orca filters the views document by role, so each signed-in session loads its own.
  const signedInAs = $derived(
    session.kind === 'signed-in' ? `${session.user.userId} ${session.user.role}` : null,
  );
  $effect(() => {
    if (signedInAs === null) forgetViews();
    else void loadViews();
  });

  $effect(() => {
    applyThemeToDocument();
  });

  onMount(() => {
    const stopHealth = serverHealth.start();
    const stopBp = initSidebarMediaListener();
    const stopMode = watchSystemMode();
    void refreshSession();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('no-transitions');
      });
    });

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- teardown must not throw if a stopper is missing at runtime
      stopHealth?.();
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- teardown must not throw if a stopper is missing at runtime
      stopBp?.();
      stopMode();
    };
  });

  function handleKeydown(e: KeyboardEvent) {
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key === 'k') {
      e.preventDefault();
      void paletteLoader.open();
    }
    if (e.key === 'Escape' && getSidebarOpen() && isMobileViewport()) {
      closeSidebar();
    }
    if (meta && e.key === '\\') {
      e.preventDefault();
      toggleSidebar();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="app">
  <AppTopbar onSearch={() => paletteLoader.open()} />
  <ServerHealthBanner />
  <div class="body">
    {#if session.kind === 'signed-in'}
      <Sidebar />
    {/if}
    <main class="content" {@attach focusableWhenScrolling}>{@render children()}</main>
  </div>
</div>

<CommandPaletteHost />
<Notification />

<style>
  :global(.sveltekit-body) {
    display: contents;
  }
  .app {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    overflow: hidden;
    max-width: 100vw;
    background: var(--color-bg);
    color: var(--color-text);
  }
  .body {
    flex: 1;
    display: flex;
    min-height: 0;
    min-width: 0;
  }
  .content {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--color-bg);
  }
</style>
