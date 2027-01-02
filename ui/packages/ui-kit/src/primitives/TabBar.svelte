<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte';
  import type { Option } from '../types';

  interface Props {
    items: Option<T>[];
    value: T;
    onchange: (v: T) => void;
    ariaLabel: string;
    /** The selected tab's panel; the bar wires it to its tab. */
    children?: Snippet<[T]>;
  }
  let { items, value, onchange, ariaLabel, children }: Props = $props();

  const id = $props.id();
  const panelId = `${id}-panel`;
  const selected = $derived(
    Math.max(
      items.findIndex(it => it.value === value),
      0,
    ),
  );
  let tablist = $state<HTMLElement>();

  function target(key: string): number | undefined {
    const last = items.length - 1;
    switch (key) {
      case 'ArrowRight':
        return selected === last ? 0 : selected + 1;
      case 'ArrowLeft':
        return selected === 0 ? last : selected - 1;
      case 'Home':
        return 0;
      case 'End':
        return last;
      default:
        return undefined;
    }
  }

  function handleKey(e: KeyboardEvent) {
    const index = target(e.key);
    const item = index === undefined ? undefined : items[index];
    if (index === undefined || !item) return;
    e.preventDefault();
    onchange(item.value);
    tablist?.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.focus();
  }
</script>

<div class="tabs" role="tablist" aria-label={ariaLabel} bind:this={tablist}>
  {#each items as it, i (it.value)}
    <button
      type="button"
      class="tab"
      role="tab"
      id={`${id}-tab-${i}`}
      aria-selected={i === selected}
      aria-controls={children ? panelId : undefined}
      tabindex={i === selected ? 0 : -1}
      onclick={() => {
        onchange(it.value);
      }}
      onkeydown={handleKey}>{it.label}</button
    >
  {/each}
</div>
{#if children}
  <div
    class="tab-panel"
    role="tabpanel"
    id={panelId}
    aria-labelledby={`${id}-tab-${selected}`}
    tabindex="0"
  >
    {@render children(value)}
  </div>
{/if}

<style>
  .tabs {
    display: flex;
    overflow-x: auto;
    border-bottom: 1px solid var(--color-border);
  }
  .tab {
    flex-shrink: 0;
    min-width: var(--tap-min);
    min-height: var(--tap-min);
    padding: var(--space-2) var(--space-3);
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    font: inherit;
    font-size: var(--text-sm);
    color: var(--color-text-dim);
    white-space: nowrap;
  }
  .tab:hover {
    color: var(--color-text);
  }
  .tab:focus-visible {
    outline-offset: -2px;
  }
  .tab[aria-selected='true'] {
    border-bottom-color: var(--color-accent);
    color: var(--color-text);
  }
  .tab-panel {
    padding-top: var(--space-4);
  }
</style>
