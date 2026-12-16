<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    selected?: boolean;
    onclick?: () => void;
    children: Snippet;
  }
  let { selected = false, onclick, children }: Props = $props();
</script>

{#if onclick}
  <button type="button" class="chip" class:selected aria-pressed={selected} {onclick}>
    {@render children()}
  </button>
{:else}
  <span class="chip" class:selected>{@render children()}</span>
{/if}

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 6px 12px;
    border: 0;
    border-radius: var(--radius-pill);
    font-family: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    white-space: nowrap;
    background: var(--color-accent-soft);
    color: var(--color-accent-dim);
  }
  button.chip:hover:not(.selected) {
    background: color-mix(in srgb, var(--color-accent-soft) 80%, var(--color-accent) 20%);
  }
  button.chip:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .selected {
    background: var(--color-text);
    color: var(--color-bg);
  }
</style>
