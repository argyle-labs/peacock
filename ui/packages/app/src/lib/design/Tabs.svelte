<script lang="ts" generics="T extends string">
  interface Props {
    tabs: readonly T[];
    value: T;
    onchange: (tab: T) => void;
    label: string;
  }
  let { tabs, value, onchange, label }: Props = $props();
</script>

<div class="tabs" role="tablist" aria-label={label}>
  {#each tabs as tab (tab)}
    <button
      type="button"
      role="tab"
      aria-selected={tab === value}
      class:selected={tab === value}
      onclick={() => { onchange(tab); }}>{tab}</button
    >
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    gap: var(--space-1);
    border-bottom: 1px solid var(--color-border);
    overflow-x: auto;
    scrollbar-width: none;
    margin-bottom: var(--space-4);
  }
  button {
    flex: none;
    padding: var(--space-2) var(--space-3);
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--color-text-dim);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  button.selected {
    color: var(--color-text);
    border-bottom-color: var(--color-accent);
    font-weight: var(--weight-semibold);
  }
</style>
