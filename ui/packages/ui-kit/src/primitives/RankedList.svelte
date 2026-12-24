<script lang="ts" generics="T extends { id: string }">
  import type { Snippet } from 'svelte';

  let {
    items,
    label,
    nameOf,
    row,
    onreorder,
    disabled = false,
  }: {
    items: T[];
    label: string;
    nameOf: (item: T) => string;
    row: Snippet<[T]>;
    onreorder: (ids: string[]) => void;
    disabled?: boolean;
  } = $props();

  const uid = $props.id();
  let dragging = $state<string | null>(null);
  let announcement = $state('');

  function move(from: number, to: number) {
    if (disabled || to < 0 || to >= items.length || from === to) return;
    const ids = items.map(item => item.id);
    const [id] = ids.splice(from, 1);
    const moved = items[from];
    if (id === undefined || moved === undefined) return;
    ids.splice(to, 0, id);
    onreorder(ids);
    announcement = `${nameOf(moved)} is now ${String(to + 1)} of ${String(items.length)}`;
  }

  function onHandleKey(e: KeyboardEvent, index: number) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(index, index - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(index, index + 1);
    }
  }

  function rankable(node: HTMLElement, id: string) {
    const start = (e: DragEvent) => {
      dragging = id;
      e.dataTransfer?.setData('text/plain', id);
    };
    const over = (e: DragEvent) => {
      e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const from = items.findIndex(item => item.id === dragging);
      dragging = null;
      move(
        from,
        items.findIndex(item => item.id === id),
      );
    };
    const end = () => {
      dragging = null;
    };
    node.draggable = !disabled;
    node.addEventListener('dragstart', start);
    node.addEventListener('dragover', over);
    node.addEventListener('drop', drop);
    node.addEventListener('dragend', end);
    return {
      destroy() {
        node.removeEventListener('dragstart', start);
        node.removeEventListener('dragover', over);
        node.removeEventListener('drop', drop);
        node.removeEventListener('dragend', end);
      },
    };
  }
</script>

<ol class="ranked" aria-label={label}>
  {#each items as item, i (item.id)}
    <li use:rankable={item.id} class:dragging={dragging === item.id}>
      <button
        type="button"
        class="handle"
        aria-label={`Reorder ${nameOf(item)}, position ${String(i + 1)} of ${String(items.length)}`}
        aria-describedby={`${uid}-hint`}
        {disabled}
        onkeydown={e => {
          onHandleKey(e, i);
        }}>⠿</button
      >
      <span class="rank">{i + 1}</span>
      <div class="body">{@render row(item)}</div>
      <span class="moves">
        <button
          type="button"
          aria-label={`Move ${nameOf(item)} up`}
          disabled={disabled || i === 0}
          onclick={() => {
            move(i, i - 1);
          }}>↑</button
        >
        <button
          type="button"
          aria-label={`Move ${nameOf(item)} down`}
          disabled={disabled || i === items.length - 1}
          onclick={() => {
            move(i, i + 1);
          }}>↓</button
        >
      </span>
    </li>
  {/each}
</ol>
<p id={`${uid}-hint`} class="hint">
  Drag a row, or focus its handle and press the up or down arrow.
</p>
<p class="live" aria-live="polite">{announcement}</p>

<style>
  .ranked {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  li {
    display: grid;
    grid-template-columns: auto auto 1fr auto;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    cursor: grab;
  }
  li.dragging {
    opacity: 0.5;
  }
  .handle {
    color: var(--color-text-dim);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    cursor: grab;
    font: inherit;
    padding: 0 var(--space-1);
  }
  .handle:focus-visible {
    border-color: var(--color-accent);
  }
  .rank {
    font-weight: var(--weight-bold);
    color: var(--color-accent);
    min-width: 1.5em;
    text-align: center;
  }
  .body {
    min-width: 0;
  }
  .moves {
    display: flex;
    gap: var(--space-1);
  }
  .moves button {
    width: 28px;
    height: 28px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
    cursor: pointer;
  }
  .moves button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .hint {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    margin: 0;
  }
</style>
