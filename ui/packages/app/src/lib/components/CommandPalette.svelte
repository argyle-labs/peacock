<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { tick } from 'svelte';
  import { pushOverlay } from '@peacock/ui-kit';
  import { navItems, type NavHref } from '$lib/nav';
  import { sessionSnapshot } from '$lib/stores/session.svelte';
  import { isCommandPaletteOpen, closeCommandPalette } from '$lib/stores/commandPalette.svelte';

  interface Entry {
    label: string;
    href: NavHref;
    section: string;
  }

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

  const session = $derived(sessionSnapshot());
  const navEntries = $derived<Entry[]>(
    session.kind === 'signed-in'
      ? navItems(session.user.role).map(i => ({
          label: i.label,
          href: i.href,
          section: i.adminOnly ? 'Admin' : 'Pages',
        }))
      : [],
  );

  const filtered = $derived(filterAndRank(navEntries, query));

  $effect(() => {
    if (open) {
      query = '';
      activeIdx = 0;
      void tick().then(() => inputEl?.focus());
    }
  });

  function filterAndRank(entries: Entry[], q: string): Entry[] {
    const term = q.trim().toLowerCase();
    if (!term) return entries.slice(0, 60);
    const scored = entries
      .map(e => ({ e, score: score(e.label.toLowerCase(), term) }))
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 60).map(s => s.e);
  }

  /** Simple substring + prefix bonus + acronym match. Good enough for v1. */
  function score(hay: string, needle: string): number {
    if (hay === needle) return 1000;
    if (hay.startsWith(needle)) return 500 + needle.length;
    const idx = hay.indexOf(needle);
    if (idx >= 0) return 200 - idx;
    // acronym: first letters of each token
    const initials = hay
      .split(/[\s._-]+/)
      .map(w => w[0])
      .join('');
    if (initials.startsWith(needle)) return 150;
    // fuzzy: chars appear in order
    let hi = 0;
    for (const c of needle) {
      hi = hay.indexOf(c, hi);
      if (hi === -1) return 0;
      hi++;
    }
    return 50;
  }

  async function execute(entry: Entry) {
    closeCommandPalette();
    await goto(resolve(entry.href));
  }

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
      const entry = filtered[activeIdx];
      if (entry) void execute(entry);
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
        type="search"
        class="cmd-input"
        placeholder="Search or run a command"
        aria-label="Search or run a command"
        autocomplete="off"
        spellcheck="false"
      />

      <div class="cmd-results">
        {#if filtered.length === 0}
          <div class="cmd-empty">No matching pages</div>
        {/if}
        {#each filtered as entry, i (entry.href)}
          <button
            class="cmd-result {i === activeIdx ? 'active' : ''}"
            onmouseenter={() => (activeIdx = i)}
            onclick={() => execute(entry)}
            type="button"
          >
            <span class="cmd-kind">→</span>
            <span class="cmd-label">{entry.label}</span>
            <span class="cmd-group">{entry.section}</span>
          </button>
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
    background: var(--color-scrim);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 12vh var(--space-4) 0;
    z-index: var(--z-modal);
  }
  .cmd-panel {
    width: min(640px, 100%);
    max-height: 70vh;
    display: flex;
    flex-direction: column;
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-lg);
    box-shadow:
      var(--shadow-lg),
      0 0 0 1px rgba(0, 0, 0, 0.04);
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

  .cmd-result {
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
  .cmd-result.active {
    background: var(--color-accent-soft);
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
