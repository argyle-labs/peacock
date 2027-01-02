<script lang="ts" generics="T extends KeyValueItem">
  import type { Snippet } from 'svelte';
  import type { KeyValueItem } from '../types';

  interface Props {
    items: T[];
    /** Draws every item's value from the item, in place of its `value`. */
    value?: Snippet<[T]>;
  }
  let { items, value }: Props = $props();
</script>

<dl class="kv">
  {#each items as item (item.key ?? item.label)}
    <div class="kv-row" class:unlabelled={item.hideLabel}>
      <dt class:visually-hidden={item.hideLabel}>{item.label}</dt>
      <dd>
        {#if value}{@render value(
            item,
          )}{:else if typeof item.value === 'function'}{@render item.value()}{:else if item.value}{item.value}{:else}—{/if}
      </dd>
    </div>
  {/each}
</dl>

<style>
  .kv {
    margin: 0;
    font-size: var(--text-sm);
  }
  .kv-row {
    display: grid;
    gap: var(--space-1) var(--space-4);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--color-border);
  }
  .kv-row:last-child {
    border-bottom: none;
  }
  dt {
    min-width: 0;
    color: var(--color-text-dim);
    overflow-wrap: anywhere;
  }
  dd {
    min-width: 0;
    margin: 0;
    color: var(--color-text);
    overflow-wrap: anywhere;
  }
  dd,
  dd :global(:not(a, button)) {
    cursor: text;
    user-select: text;
  }
  @media (min-width: 768px) {
    .kv-row:not(.unlabelled) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    }
  }
</style>
