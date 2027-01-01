<script lang="ts">
  import { IconButton, SidebarToggleIcon } from '@peacock/ui-kit';
  import AppBrand from '$lib/components/AppBrand.svelte';
  import SearchButton from '$lib/components/SearchButton.svelte';
  import ThemeMenu from '$lib/components/ThemeMenu.svelte';
  import UserMenu from '$lib/components/UserMenu.svelte';
  import { getSidebarOpen, toggleSidebar } from '$lib/stores/sidebar.svelte';
  import { sessionSnapshot } from '$lib/stores/session.svelte';
  import { shell } from '$lib/nav';

  interface Props {
    onSearch: () => void;
  }
  let { onSearch }: Props = $props();

  const sidebarOpen = $derived(getSidebarOpen());
  const session = $derived(sessionSnapshot());
  const text = $derived(shell().text());
</script>

<header class="topbar">
  <div class="side">
    {#if session.kind === 'signed-in'}
      <IconButton
        onclick={toggleSidebar}
        title={text.toggleNavHint}
        ariaLabel={sidebarOpen ? text.closeNav : text.openNav}
      >
        <SidebarToggleIcon />
      </IconButton>
    {/if}
    <AppBrand />
  </div>

  <div class="side">
    {#if session.kind === 'signed-in'}
      <SearchButton onclick={onSearch} />
    {/if}
    <ThemeMenu />
    {#if session.kind === 'signed-in'}
      <UserMenu user={session.user} />
    {/if}
  </div>
</header>

<style>
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 0 var(--gutter);
    padding-top: env(safe-area-inset-top);
    min-height: var(--nav-height);
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface);
    flex-shrink: 0;
  }
  .side {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  @media (min-width: 768px) {
    .side {
      gap: var(--space-3);
    }
  }
</style>
