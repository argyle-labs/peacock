<script lang="ts">
  import type { Snippet } from 'svelte';
  let { label, children }: { label: string; children: Snippet } = $props();
</script>

<label class="field">
  <span>{label}</span>
  {@render children()}
</label>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    margin-bottom: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  .field :global(input:not([type='checkbox']):not([type='range'])),
  .field :global(select) {
    width: 100%;
    max-width: 24rem;
    box-sizing: border-box;
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
</style>
