<script lang="ts">
  import type { MeOk } from '$lib/client/types.gen';
  import { isAdmin } from '$lib/nav';
  import GlobalSearch from '$lib/components/GlobalSearch.svelte';
  import NotificationBell from '$lib/components/NotificationBell.svelte';
  import PrivacyToggle from '$lib/components/PrivacyToggle.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import UserMenu from '$lib/components/UserMenu.svelte';
  import { canTogglePrivacy } from '$lib/privacy/privacy.svelte';

  let { user }: { user: MeOk | null } = $props();

  const admin = $derived(user !== null && isAdmin(user.role));
</script>

<header class="topbar">
  {#if user}
    <div class="top-search"><GlobalSearch placement="top" /></div>
  {/if}
  <div class="actions">
    {#if user}<NotificationBell {admin} />{/if}
    {#if canTogglePrivacy(user)}<PrivacyToggle />{/if}
    <ThemeToggle />
    {#if user}<UserMenu {user} />{/if}
  </div>
</header>

<style>
  .topbar {
    position: sticky;
    top: 0;
    z-index: var(--z-nav);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--nav-height);
    padding: 0 var(--gutter);
    background: var(--nav-bg);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
    margin-left: auto;
  }
  @media (max-width: 767px) {
    .topbar {
      padding: 0 var(--space-3);
    }
    .top-search {
      display: none;
    }
  }
</style>
