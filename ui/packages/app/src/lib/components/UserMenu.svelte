<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { MeOk } from '$lib/client/types.gen';
  import { signOut } from '$lib/stores/session.svelte';
  import { FONT_SIZES, getFontSize, setFontSize } from '$lib/stores/theme.svelte';

  let { user }: { user: MeOk } = $props();

  let open = $state(false);
  const fontSize = $derived(getFontSize());
  let root: HTMLDivElement | undefined = $state();

  function handleDocClick(e: MouseEvent) {
    if (!open || !root) return;
    if (!root.contains(e.target as Node)) open = false;
  }

  $effect(() => {
    document.addEventListener('click', handleDocClick);
    return () => {
      document.removeEventListener('click', handleDocClick);
    };
  });

  async function onChangePassword() {
    open = false;
    await goto(resolve('/account/password'));
  }

  async function onSignOut() {
    open = false;
    await signOut();
  }
</script>

<div class="user-menu" bind:this={root}>
  <button
    class="user-btn"
    onclick={() => (open = !open)}
    aria-haspopup="menu"
    aria-expanded={open}
    title="Account"
  >
    <span class="name">{user.username}</span>
    <span class="caret" aria-hidden="true">▾</span>
  </button>

  {#if open}
    <div class="dropdown" role="menu">
      <div class="meta">
        <div class="username">{user.username}</div>
        <div class="role-line">{user.role}</div>
      </div>
      <div class="font-size" role="group" aria-label="Font size">
        {#each FONT_SIZES as f (f.id)}
          <button
            class="size {fontSize === f.id ? 'active' : ''}"
            onclick={() => {
              setFontSize(f.id);
            }}
            aria-pressed={fontSize === f.id}
            aria-label="Font size: {f.label}"
            title={f.label}
          >
            {f.symbol}
          </button>
        {/each}
      </div>
      <button class="item" role="menuitem" onclick={onChangePassword}> Change password </button>
      <button class="item" role="menuitem" onclick={onSignOut}>Sign out</button>
    </div>
  {/if}
</div>

<style>
  .user-menu {
    position: relative;
  }
  .user-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    max-width: 160px;
    padding: 0 var(--space-3);
    background: transparent;
    color: var(--color-text-muted);
    border: 0;
    border-radius: var(--radius-md);
    cursor: pointer;
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
  }
  .user-btn:hover {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 767px) {
    .user-btn {
      max-width: 96px;
      padding: 0 var(--space-2);
    }
  }
  .caret {
    color: var(--color-text-dim);
  }

  .dropdown {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    min-width: 180px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-lg);
    padding: 4px;
    z-index: var(--z-popover);
  }
  .meta {
    padding: 6px 8px;
    border-bottom: 1px solid var(--color-border);
    margin-bottom: 4px;
  }
  .username {
    font-size: var(--text-xs);
    font-weight: var(--weight-semibold);
    color: var(--color-text);
  }
  .role-line {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-dim);
  }
  .font-size {
    display: flex;
    gap: 4px;
    padding: 3px;
    margin-bottom: 4px;
    background: var(--color-surface-2);
    border-radius: 4px;
  }
  .size {
    flex: 1;
    height: 24px;
    background: transparent;
    color: var(--color-text-dim);
    border: none;
    border-radius: 3px;
    cursor: pointer;
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
  }
  .size.active {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
  }
  .item {
    display: block;
    width: 100%;
    text-align: left;
    background: transparent;
    border: none;
    padding: 6px 8px;
    color: var(--color-text);
    font-size: var(--text-xs);
    cursor: pointer;
    border-radius: 3px;
  }
  .item:hover {
    background: var(--color-surface-2);
  }
</style>
