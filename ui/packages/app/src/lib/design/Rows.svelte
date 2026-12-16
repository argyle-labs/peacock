<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<ul class="rows">{@render children()}</ul>

<style>
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rows :global(> li) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--color-border);
    min-width: 0;
  }
  .rows :global(> li:first-child) {
    border-top: 0;
  }
  .rows :global(.grow) {
    flex: 1 1 12rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .rows :global(.dim) {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .rows :global(a) {
    color: var(--color-text);
    font-weight: var(--weight-medium);
  }
</style>
