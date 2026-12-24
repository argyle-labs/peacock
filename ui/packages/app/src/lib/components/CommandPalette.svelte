<script lang="ts">
  import { tick } from 'svelte';
  import { pushOverlay } from '@peacock/ui-kit';
  import { call } from '$lib/proposed/client';
  import type { NavResult } from '$lib/proposed/nav';
  import type { Text } from '$lib/proposed/plan';
  import NavLink from '$lib/screens/shared/NavLink.svelte';
  import { isCommandPaletteOpen, closeCommandPalette } from '$lib/stores/commandPalette.svelte';
  import { plain } from '$lib/stores/privacy.svelte';

  const open = $derived(isCommandPaletteOpen());
  const overlayToken = {};

  // Registering as the topmost overlay keeps an open Drawer's Escape and Tab
  // trap from acting while the palette is up.
  $effect(() => {
    return open ? pushOverlay(overlayToken) : undefined;
  });

  let query = $state('');
  let activeIdx = $state(0);
  let inputEl: HTMLInputElement | null = $state(null);

  let filtered = $state<NavResult[]>([]);
  let empty = $state<Text>([]);
  let asked = 0;

  $effect(() => {
    if (open) {
      query = '';
      activeIdx = 0;
      void tick().then(() => inputEl?.focus());
    }
  });

  $effect(() => {
    if (!open) return;
    const q = query;
    asked += 1;
    const mine = asked;
    call('nav.search', { query: q }).then(
      out => {
        if (mine !== asked) return;
        filtered = out.results;
        empty = out.empty;
      },
      () => {
        if (mine === asked) filtered = [];
      },
    );
  });

  let resultsEl: HTMLElement | null = $state(null);

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCommandPalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = Math.min(activeIdx + 1, filtered.length - 1);
      scrollActiveIntoView();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = Math.max(activeIdx - 1, 0);
      scrollActiveIntoView();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      resultsEl?.querySelectorAll('a')[activeIdx]?.click();
    }
  }

  function scrollActiveIntoView() {
    void tick().then(() => {
      const el = document.querySelector('.cmd-result.active');
      el?.scrollIntoView({ block: 'nearest' });
    });
  }
</script>

{#if open}
  <div
    class="cmd-scrim"
    onclick={e => {
      if (e.target === e.currentTarget) closeCommandPalette();
    }}
    role="presentation"
  >
    <div class="cmd-panel" role="dialog" aria-modal="true" aria-label="Command palette">
      <input
        bind:this={inputEl}
        bind:value={query}
        oninput={() => (activeIdx = 0)}
        onkeydown={handleKey}
        type="text"
        class="cmd-input"
        placeholder="Search pages…"
        autocomplete="off"
        spellcheck="false"
      />

      <div class="cmd-results" bind:this={resultsEl}>
        {#if filtered.length === 0}
          <div class="cmd-empty">{plain(empty)}</div>
        {/if}
        {#each filtered as entry, i (entry.id)}
          <NavLink
            class="cmd-result"
            target={entry.target}
            active={i === activeIdx}
            onmouseenter={() => (activeIdx = i)}
            onclick={closeCommandPalette}
          >
            <span class="cmd-kind">→</span>
            <span class="cmd-label">{entry.label}</span>
            <span class="cmd-group">{entry.section}</span>
          </NavLink>
        {/each}
      </div>

      <div class="cmd-footer">
        <span><kbd>↑</kbd> <kbd>↓</kbd> navigate</span>
        <span><kbd>↵</kbd> select</span>
        <span><kbd>esc</kbd> close</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .cmd-scrim {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 12vh;
    z-index: var(--z-modal);
  }
  .cmd-panel {
    width: min(640px, 90vw);
    max-height: 70vh;
    display: flex;
    flex-direction: column;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    overflow: hidden;
  }
  .cmd-input {
    width: 100%;
    background: transparent;
    color: var(--color-text);
    border: none;
    border-bottom: 1px solid var(--color-border);
    padding: var(--space-4);
    font-size: var(--text-base);
    outline: none;
  }
  .cmd-input::placeholder {
    color: var(--color-text-dim);
  }

  .cmd-results {
    overflow-y: auto;
    padding: var(--space-2) 0;
    min-height: 60px;
  }
  .cmd-empty {
    padding: var(--space-4);
    text-align: center;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  :global(.cmd-result) {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 8px var(--space-4);
    background: transparent;
    border: none;
    text-align: left;
    color: var(--color-text-muted);
    cursor: pointer;
    font-size: var(--text-sm);
  }
  :global(.cmd-result.active) {
    background: var(--color-surface-2);
    color: var(--color-text);
  }

  .cmd-kind {
    width: 14px;
    color: var(--color-accent);
    text-align: center;
    font-size: 11px;
  }
  .cmd-label {
    flex: 1;
  }
  .cmd-group {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-dim);
  }

  .cmd-footer {
    display: flex;
    gap: var(--space-4);
    padding: 6px var(--space-4);
    border-top: 1px solid var(--color-border);
    font-size: 10px;
    color: var(--color-text-dim);
  }
  kbd {
    background: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: 3px;
    padding: 0 4px;
    font-family: var(--font-mono);
    font-size: 10px;
  }
</style>
