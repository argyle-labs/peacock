<script lang="ts">
  import '@peacock/ui-kit/tokens.css';
  import '$lib/clientConfig';
  import { onMount, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { serverHealth } from '$lib/stores/serverHealth';
  import { sessionSnapshot, refreshSession } from '$lib/stores/session.svelte';
  import { applyAuthRedirect } from '$lib/stores/authRedirect.svelte';
  import { applyLookToDocument, applyThemeToDocument } from '$lib/stores/themeApply.svelte';
  import { followSystemMode } from '$lib/stores/theme.svelte';
  import { paletteLoader } from '$lib/stores/paletteLoader.svelte';
  import { isAdmin, navArea } from '$lib/nav';
  import Notification from '$lib/components/Notification.svelte';
  import AppNav from '$lib/components/AppNav.svelte';
  import PrivacyBanner from '$lib/components/PrivacyBanner.svelte';
  import ServerHealthBanner from '$lib/components/ServerHealthBanner.svelte';
  import CommandPaletteHost from '$lib/components/CommandPaletteHost.svelte';
  import FloatingSearch from '$lib/components/FloatingSearch.svelte';

  let { children }: { children: Snippet } = $props();

  const session = $derived(sessionSnapshot());
  const user = $derived(session.kind === 'signed-in' ? session.user : null);
  const area = $derived(navArea(page.url.pathname));
  const look = $derived(user && area === 'home' ? 'media' : undefined);
  const canRender = $derived(
    session.kind !== 'loading' && (area !== 'admin' || (user !== null && isAdmin(user.role))),
  );

  $effect(() => {
    applyAuthRedirect(page.url.pathname);
  });

  $effect(() => {
    applyThemeToDocument();
  });

  $effect(() => {
    if (session.kind !== 'loading') applyLookToDocument(look);
  });

  onMount(() => {
    const stopHealth = serverHealth.start();
    const stopSystemMode = followSystemMode();
    void refreshSession();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('no-transitions');
      });
    });

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- teardown must not throw if a stopper is missing at runtime
      stopHealth?.();
      stopSystemMode();
    };
  });

  function handleKeydown(e: KeyboardEvent) {
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key === 'k') {
      e.preventDefault();
      void paletteLoader.toggle();
    } else if (e.key === '/' && !meta && !e.altKey && !isTyping(e.target)) {
      e.preventDefault();
      void paletteLoader.open();
    }
  }

  function isTyping(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLElement &&
      (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    );
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="app">
  <PrivacyBanner />
  <AppNav {user} {area} pathname={page.url.pathname} />
  <ServerHealthBanner />
  <main class="content">
    {#if canRender}{@render children()}{/if}
  </main>
</div>

{#if user}<FloatingSearch onclick={() => paletteLoader.open()} />{/if}
<CommandPaletteHost />
<Notification />

<style>
  :global(.sveltekit-body) {
    display: contents;
  }
  .app {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background: var(--gradient-page);
    background-attachment: fixed;
    color: var(--color-text);
  }
  .content {
    flex: 1;
    width: 100%;
    max-width: var(--content-max);
    margin: 0 auto;
    padding: var(--space-4) var(--space-10) var(--space-10);
  }
  @media (max-width: 767px) {
    .content {
      padding: var(--space-2) var(--space-4) calc(var(--tabbar-height) + var(--space-6));
    }
  }
</style>
