<script lang="ts" generics="T extends CommandEntry">
  import type { CommandEntry } from '../types';
  import { tick } from 'svelte';
  import { pushOverlay } from '../utils/overlayFocus';
  import Icon from './Icon.svelte';

  interface Props {
    open: boolean;
    entries: T[];
    ariaLabel: string;
    placeholder: string;
    emptyText: string;
    onselect: (entry: T) => void;
    onclose: () => void;
  }
  let { open, entries, ariaLabel, placeholder, emptyText, onselect, onclose }: Props = $props();

  const MAX_RESULTS = 60;
  const id = $props.id();
  const listId = `${id}-results`;
  const overlayToken = {};

  let query = $state('');
  let active = $state(0);
  let input = $state<HTMLInputElement>();
  let list = $state<HTMLElement>();

  const results = $derived(rank(entries, query.trim().toLowerCase()).slice(0, MAX_RESULTS));

  // Registering as the topmost overlay keeps an open Drawer's Escape and Tab
  // trap from acting while the menu is up.
  $effect(() => {
    return open ? pushOverlay(overlayToken) : undefined;
  });

  $effect(() => {
    if (!open) return;
    query = '';
    active = 0;
    void tick().then(() => input?.focus());
  });

  function rank(all: T[], term: string): T[] {
    if (!term) return all;
    return all
      .map(entry => ({ entry, score: score(entry.label.toLowerCase(), term) }))
      .filter(scored => scored.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(scored => scored.entry);
  }

  function score(label: string, term: string): number {
    if (label === term) return 1000;
    if (label.startsWith(term)) return 500;
    const at = label.indexOf(term);
    if (at >= 0) return 200 - at;
    const initials = label
      .split(/[\s._-]+/)
      .map(word => word.charAt(0))
      .join('');
    if (initials.startsWith(term)) return 20;
    return inOrder(label, term) ? 10 : 0;
  }

  function inOrder(label: string, term: string): boolean {
    let from = 0;
    for (const char of term) {
      from = label.indexOf(char, from) + 1;
      if (from === 0) return false;
    }
    return true;
  }

  function move(to: number) {
    active = Math.max(0, Math.min(to, results.length - 1));
    void tick().then(() => {
      list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    });
  }

  function choose(entry: T | undefined) {
    if (!entry) return;
    onclose();
    onselect(entry);
  }

  function handleKey(e: KeyboardEvent) {
    const actions: Partial<Record<string, () => void>> = {
      Escape: onclose,
      Tab: () => undefined,
      ArrowDown: () => {
        move(active + 1);
      },
      ArrowUp: () => {
        move(active - 1);
      },
      Enter: () => {
        choose(results[active]);
      },
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  }
</script>

{#if open}
  <div
    class="scrim"
    role="presentation"
    onclick={e => {
      if (e.target === e.currentTarget) onclose();
    }}
  >
    <div class="panel" role="dialog" aria-modal="true" aria-label={ariaLabel}>
      <input
        bind:this={input}
        bind:value={query}
        oninput={() => (active = 0)}
        onkeydown={handleKey}
        type="text"
        role="combobox"
        aria-label={placeholder}
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={results.length > 0 ? `${id}-${active}` : undefined}
        {placeholder}
        autocomplete="off"
        spellcheck="false"
      />
      <div class="results" role="listbox" id={listId} aria-label={ariaLabel} bind:this={list}>
        {#each results as entry, i (entry.key)}
          <button
            type="button"
            class="result"
            role="option"
            id={`${id}-${i}`}
            aria-selected={i === active}
            tabindex="-1"
            onmouseenter={() => (active = i)}
            onclick={() => {
              choose(entry);
            }}
          >
            <span class="result-icon"><Icon name={entry.icon} /></span>
            <span class="result-label">{entry.label}</span>
            <span class="result-group">{entry.group}</span>
          </button>
        {/each}
      </div>
      {#if results.length === 0}<p class="nothing" role="status">{emptyText}</p>{/if}
    </div>
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 12vh var(--space-4) var(--space-4);
    background: var(--color-scrim);
  }
  .panel {
    display: flex;
    flex-direction: column;
    width: min(640px, 100%);
    max-height: 70vh;
    overflow: hidden;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
  }
  input {
    flex-shrink: 0;
    width: 100%;
    min-width: 0;
    padding: var(--space-4);
    background: transparent;
    border: none;
    border-bottom: 1px solid var(--color-border);
    color: var(--color-text);
    font: inherit;
  }
  input:focus-visible {
    outline-offset: -2px;
  }
  input::placeholder {
    color: var(--color-text-dim);
    opacity: 1;
  }
  .results {
    overflow-y: auto;
  }
  .result {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: max(36px, var(--tap-min));
    padding: var(--space-1) var(--space-4);
    background: transparent;
    border: none;
    color: var(--color-text-muted);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
  }
  .result[aria-selected='true'] {
    background: var(--color-surface-2);
    color: var(--color-text);
  }
  .result-icon {
    display: inline-flex;
    color: var(--color-accent);
  }
  .result-label {
    flex: 1;
  }
  .result-group {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
  .nothing {
    margin: 0;
    padding: var(--space-4);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    text-align: center;
  }
</style>
