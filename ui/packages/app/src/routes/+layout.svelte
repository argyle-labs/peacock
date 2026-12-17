<script lang="ts">
  import '@peacock/ui-kit/tokens.css';
  import '$lib/clientConfig';
  import { startOrcaDesign } from '$lib/design/orcaSource.svelte';
  import { onMount, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { fly } from 'svelte/transition';
  import { motionMs } from '$lib/utils/motion';
  import { resolve } from '$app/paths';
  import { serverHealth } from '$lib/stores/serverHealth';
  import { sessionSnapshot, refreshSession, stopSessionRetry } from '$lib/stores/session.svelte';
  import { applyAuthRedirect } from '$lib/stores/authRedirect.svelte';
  import { applyThemeToDocument } from '$lib/stores/themeApply.svelte';
  import { followSystemMode } from '$lib/stores/theme.svelte';
  import { requestSearch, toggleSearch } from '$lib/stores/search.svelte';
  import { isAdmin, isAdminPath } from '$lib/nav';
  import Notification from '$lib/components/Notification.svelte';
  import AppNav from '$lib/components/AppNav.svelte';
  import TopBar from '$lib/components/TopBar.svelte';
  import PrivacyBanner from '$lib/components/PrivacyBanner.svelte';
  import {
    canTogglePrivacy,
    enforcePrivacyFor,
    followPrivacyAcrossTabs,
  } from '$lib/privacy/privacy.svelte';
  import ServerHealthBanner from '$lib/components/ServerHealthBanner.svelte';

  let { children }: { children: Snippet } = $props();

  const session = $derived(sessionSnapshot());
  const user = $derived(session.kind === 'signed-in' ? session.user : null);
  const blocked = $derived(
    isAdminPath(page.url.pathname) && (user === null || !isAdmin(user.role)),
  );

  $effect(() => {
    applyAuthRedirect(page.url.pathname);
  });

  $effect(() => {
    if (session.kind === 'anonymous' || session.kind === 'signed-in') enforcePrivacyFor(user);
  });

  const signedInId = $derived(user?.user_id ?? null);
  const signedInAdmin = $derived(user !== null && isAdmin(user.role));

  $effect(() => {
    if (signedInId === null) return;
    return startOrcaDesign(signedInId, signedInAdmin);
  });

  $effect(() => {
    applyThemeToDocument();
  });

  onMount(() => {
    const stopHealth = serverHealth.start();
    const stopSystemMode = followSystemMode();
    const stopPrivacySync = followPrivacyAcrossTabs();
    void refreshSession();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('no-transitions');
      });
    });

    return () => {
      stopHealth();
      stopSystemMode();
      stopSessionRetry();
      stopPrivacySync();
    };
  });

  function handleKeydown(e: KeyboardEvent) {
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key === 'k') {
      e.preventDefault();
      toggleSearch();
    } else if (e.key === '/' && !meta && !e.altKey && !isTyping(e.target)) {
      e.preventDefault();
      requestSearch();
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
  <TopBar {user} />
  <div class="frame">
    {#if user}<AppNav {user} pathname={page.url.pathname} />{/if}
    <div class="column">
      <PrivacyBanner canTurnOff={canTogglePrivacy(user)} />
      <ServerHealthBanner />
      <main class="content">
        {#if session.kind !== 'loading' && !blocked}
          {#key page.url.pathname}
            <div class="page-in" in:fly={{ y: 8, duration: motionMs(180) }}>
              {@render children()}
            </div>
          {/key}
        {:else if blocked && user}
          <section class="unavailable">
            <h1>Not available</h1>
            <p>This page isn't available on your account.</p>
            <a href={resolve('/')}>Go to Home</a>
          </section>
        {/if}
      </main>
    </div>
  </div>
</div>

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
  .frame {
    display: flex;
    flex: 1;
    min-width: 0;
  }
  .column {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .content {
    flex: 1;
    width: 100%;
    min-width: 0;
    max-width: var(--content-max);
    margin: 0 auto;
    padding: var(--space-6) var(--gutter) var(--space-10);
    overflow-wrap: break-word;
  }
  .unavailable {
    padding: var(--space-10) 0;
    text-align: center;
    color: var(--color-text-muted);
  }
  @media (max-width: 767px) {
    .content {
      padding-top: var(--space-3);
      padding-bottom: calc(var(--tabbar-height) + var(--space-6));
    }
  }
</style>
