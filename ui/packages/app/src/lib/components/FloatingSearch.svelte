<script lang="ts">
  import { SearchIcon } from '@peacock/ui-kit';

  let { onclick }: { onclick: () => void } = $props();
</script>

<button
  type="button"
  class="floating-search"
  {onclick}
  aria-label="Search"
  title="Search (/ or ⌘K)"
>
  <SearchIcon />
  <span class="label">Search</span>
  <kbd>/</kbd>
</button>

<style>
  .floating-search {
    position: fixed;
    right: var(--space-6);
    bottom: var(--space-6);
    z-index: var(--z-nav);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: 44px;
    padding: 0 var(--space-4);
    background: var(--color-surface);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
    box-shadow: var(--shadow-lg);
    cursor: pointer;
    font-size: var(--text-sm);
  }
  .floating-search:hover {
    border-color: var(--color-accent);
  }
  kbd {
    font-family: var(--font-mono);
    font-size: 10px;
    border: 1px solid var(--color-border);
    border-radius: 3px;
    padding: 0 4px;
    color: var(--color-text-dim);
  }
  @media (max-width: 767px) {
    .floating-search {
      bottom: calc(var(--tabbar-height) + var(--space-4));
      right: var(--space-4);
      width: 44px;
      padding: 0;
      justify-content: center;
    }
    .label,
    kbd {
      display: none;
    }
  }
</style>
