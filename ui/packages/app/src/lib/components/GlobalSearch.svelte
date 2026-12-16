<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { tick } from 'svelte';
  import { fly } from 'svelte/transition';
  import { SearchIcon } from '@peacock/ui-kit';
  import { currentUser } from '$lib/design/currentUser.svelte';
  import { design } from '$lib/design/source.svelte';
  import { navItems } from '$lib/nav';
  import { rankEntries, searchEntries, type SearchEntry } from '$lib/searchEntries';
  import {
    searchCloseRequests,
    searchFocusRequests,
    setSearchOpen,
  } from '$lib/stores/search.svelte';
  import { motionMs } from '$lib/utils/motion';

  interface Props {
    placement: 'top' | 'bottom';
    onopen?: () => void;
  }
  let { placement, onopen }: Props = $props();

  const uid = $props.id();
  const listId = `search-results-${uid}`;
  let root: HTMLDivElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();
  let open = $state(false);
  let query = $state('');
  let active = $state(0);
  let returnTo: HTMLElement | null = null;

  const me = $derived(currentUser());
  const entries = $derived(
    searchEntries(design(), me ? navItems(me.admin ? 'admin' : 'member') : [], me),
  );
  const results = $derived(rankEntries(entries, query));
  const groups = $derived(
    results.reduce<{ section: string; items: { entry: SearchEntry; index: number }[] }[]>(
      (out, entry, index) => {
        const last = out.at(-1);
        if (last?.section === entry.section) last.items.push({ entry, index });
        else out.push({ section: entry.section, items: [{ entry, index }] });
        return out;
      },
      [],
    ),
  );

  function visible(): boolean {
    return root !== undefined && root.offsetParent !== null;
  }

  let seenFocus = searchFocusRequests();
  $effect(() => {
    const now = searchFocusRequests();
    if (now === seenFocus) return;
    seenFocus = now;
    if (!visible()) return;
    returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    input?.focus();
  });

  let seenClose = searchCloseRequests();
  $effect(() => {
    const now = searchCloseRequests();
    if (now === seenClose) return;
    seenClose = now;
    if (open) close(true);
  });

  function expand() {
    if (open) return;
    onopen?.();
    open = true;
    active = 0;
    setSearchOpen(true);
  }

  function close(restoreFocus: boolean) {
    open = false;
    query = '';
    setSearchOpen(false);
    if (!restoreFocus) return;
    const back = returnTo;
    returnTo = null;
    if (back && back !== input && back !== document.body && document.contains(back)) back.focus();
    if (document.activeElement === input) input.blur();
  }

  async function choose(entry: SearchEntry) {
    close(false);
    input?.blur();
    const target = entry.target;
    if (target.kind === 'page') await goto(resolve(target.href));
    else if (target.kind === 'system') await goto(resolve('/systems/[id]', { id: target.id }));
    else await goto(resolve('/services/[id]', { id: target.id }));
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      expand();
      active = Math.max(0, Math.min(active + 1, results.length - 1));
      void scrollActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = Math.max(active - 1, 0);
      void scrollActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const entry = results[active];
      if (entry) void choose(entry);
    }
  }

  async function scrollActive() {
    await tick();
    root?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function onDocumentPointer(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) close(false);
  }
</script>

<svelte:document onpointerdown={onDocumentPointer} />

<div bind:this={root} class="search {placement}" class:open>
  <label class="field">
    <SearchIcon size={16} />
    <span class="sr">Search</span>
    <input
      bind:this={input}
      bind:value={
        () => query,
        next => {
          query = next;
          active = 0;
          expand();
        }
      }
      type="search"
      role="combobox"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={open && results[active] ? `${listId}-${String(active)}` : undefined}
      placeholder="Search"
      autocomplete="off"
      spellcheck="false"
      onfocus={expand}
      onkeydown={onKey}
    />
    {#if !open && placement === 'top'}<kbd>/ or Ctrl K</kbd>{/if}
  </label>
  {#if open}
    <div
      class="results"
      transition:fly={{ y: placement === 'top' ? -6 : 6, duration: motionMs(160) }}
    >
      {#if results.length === 0}
        <p class="empty">Nothing matches.</p>
      {/if}
      <ul id={listId} role="listbox" aria-label="Search results">
        {#each groups as group (group.section)}
          <li role="presentation" class="group">{group.section}</li>
          {#each group.items as { entry, index } (entry.id)}
            <li
              id={`${listId}-${String(index)}`}
              role="option"
              aria-selected={index === active}
              class="result"
              onpointerenter={() => (active = index)}
              onpointerdown={e => {
                e.preventDefault();
                void choose(entry);
              }}
            >
              <span class="label">{entry.label}</span>
              {#if entry.sub}<span class="sub">{entry.sub}</span>{/if}
            </li>
          {/each}
        {/each}
      </ul>
    </div>
  {/if}
</div>

<style>
  .search {
    position: relative;
    width: min(320px, 40vw);
    transition: width 200ms ease;
  }
  .search.top.open {
    width: min(560px, 60vw);
  }
  .field {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 36px;
    padding: 0 var(--space-2) 0 var(--space-3);
    background: var(--color-surface);
    color: var(--color-text-dim);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
  }
  .open .field {
    border-color: var(--color-accent);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    outline: none;
  }
  kbd {
    flex-shrink: 0;
    padding: 0 6px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .results {
    position: absolute;
    left: 0;
    right: 0;
    z-index: var(--z-popover);
    max-height: min(60vh, 480px);
    overflow-y: auto;
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
  }
  .top .results {
    top: 100%;
  }
  .bottom .results {
    bottom: 100%;
    max-height: calc(100vh - var(--nav-height) - var(--tabbar-height) - var(--space-4));
  }
  ul {
    margin: 0;
    padding: var(--space-1);
    list-style: none;
  }
  .group {
    padding: var(--space-2) var(--space-3) var(--space-1);
    font-size: var(--text-xs);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }
  .result {
    display: flex;
    gap: var(--space-3);
    align-items: baseline;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-text-muted);
    cursor: pointer;
  }
  .result[aria-selected='true'] {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .label {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .sub {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  .empty {
    margin: 0;
    padding: var(--space-4);
    color: var(--color-text-dim);
    text-align: center;
  }
  .bottom {
    width: 100%;
  }
  @media (prefers-reduced-motion: reduce) {
    .search {
      transition: none;
    }
  }
</style>
