<script lang="ts">
  export interface LinkItem {
    label: string;
    href: string;
    current: boolean;
  }

  let {
    items,
    label,
    variant = 'tabs',
  }: { items: LinkItem[]; label: string; variant?: 'tabs' | 'chips' } = $props();
</script>

<nav aria-label={label} class={variant}>
  {#each items as item (item.href)}
    <a href={item.href} aria-current={item.current ? 'page' : undefined}>{item.label}</a>
  {/each}
</nav>

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  a {
    color: var(--color-text-muted);
    text-decoration: none;
    font-size: var(--text-sm);
    padding: var(--space-1) var(--space-3);
  }
  .tabs {
    border-bottom: 1px solid var(--color-border);
    gap: 0;
  }
  .tabs a {
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
  }
  .tabs a[aria-current='page'] {
    color: var(--color-text);
    border-bottom-color: var(--color-accent);
    font-weight: var(--weight-semibold);
  }
  .chips a {
    border: 1px solid var(--color-border);
    border-radius: 999px;
    font-size: var(--text-xs);
  }
  .chips a[aria-current='page'] {
    background: var(--color-accent);
    border-color: var(--color-accent);
    color: var(--color-bg);
  }
</style>
