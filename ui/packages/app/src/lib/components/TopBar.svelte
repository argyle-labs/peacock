<script lang="ts">
  import { SearchIcon, Tooltip } from '@peacock/ui-kit';
  import type { MeOk } from '$lib/client/types.gen';
  import { isAdmin } from '$lib/nav';
  import { paletteLoader } from '$lib/stores/paletteLoader.svelte';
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
    <Tooltip text="Search (/ or ⌘K)">
      <button type="button" class="search" aria-label="Search" onclick={() => paletteLoader.open()}>
        <SearchIcon size={16} />
        <span class="search-text">Search</span>
        <kbd>/</kbd>
      </button>
    </Tooltip>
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
    backdrop-filter: blur(8px);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
    margin-left: auto;
  }
  .search {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    width: min(320px, 40vw);
    height: 36px;
    padding: 0 var(--space-2) 0 var(--space-3);
    background: var(--color-surface);
    color: var(--color-text-dim);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
    font: inherit;
    font-size: var(--text-sm);
  }
  .search:hover {
    border-color: var(--color-border-strong);
    color: var(--color-text);
  }
  .search-text {
    flex: 1;
    text-align: left;
  }
  kbd {
    padding: 0 6px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }

  @media (max-width: 767px) {
    .topbar {
      height: 52px;
      padding: 0 var(--space-3);
    }
    .search {
      justify-content: center;
      width: 36px;
      padding: 0;
      border: 0;
      background: transparent;
    }
    .search-text,
    kbd {
      display: none;
    }
  }
</style>
