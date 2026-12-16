<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { Icon, Tooltip } from '@peacock/ui-kit';
  import { actionList, notifyList, notifyUpdate } from '$lib/client/sdk.gen';
  import { unwrap } from '$lib/stores/runTool';
  import { relTime } from '$lib/utils/format';
  import {
    badgeLabel,
    fromApprovals,
    fromNotifications,
    newestFirst,
    unreadCount,
    type FeedItem,
  } from '$lib/notificationFeed';

  let { admin }: { admin: boolean } = $props();

  let items = $state<FeedItem[]>([]);
  let open = $state(false);
  let bell: HTMLButtonElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();

  const unread = $derived(unreadCount(items));
  const badge = $derived(badgeLabel(unread));

  async function load() {
    const [notes, approvals] = await Promise.allSettled([
      unwrap(notifyList({ body: { limit: 50 } })),
      admin ? unwrap(actionList({ body: { state: 'pending' } })) : Promise.resolve({ items: [] }),
    ]);
    items = newestFirst([
      ...(notes.status === 'fulfilled' ? fromNotifications(notes.value.notifications) : []),
      ...(approvals.status === 'fulfilled' ? fromApprovals(approvals.value.items) : []),
    ]);
  }

  onMount(() => {
    void load();
  });

  async function markRead(item: FeedItem) {
    if (!item.dismissable) return;
    await unwrap(notifyUpdate({ body: { action: 'dismiss', key: item.id } }));
    items = items.map(i => (i.id === item.id ? { ...i, unread: false, dismissable: false } : i));
  }

  async function markAllRead() {
    await Promise.allSettled(items.filter(i => i.dismissable).map(markRead));
    await tick();
    focusables()[0]?.focus();
  }

  function closeOnEscape(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      hide();
    }
  }

  function toggle() {
    if (open) hide();
    else void show();
  }

  async function show() {
    open = true;
    void load();
    await tick();
    focusables()[0]?.focus();
  }

  function hide() {
    open = false;
    bell?.focus();
  }

  function focusables(): HTMLElement[] {
    return panel ? [...panel.querySelectorAll<HTMLElement>('button')] : [];
  }

  function onPanelKey(e: KeyboardEvent) {
    const all = focusables();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      all[(at + step + all.length) % all.length]?.focus();
    } else if (e.key === 'Tab' && all.length > 0) {
      const edge = e.shiftKey ? 0 : all.length - 1;
      if (at === edge) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0]?.focus();
      }
    }
  }
</script>

<svelte:window onkeydown={closeOnEscape} />

<div class="bell-root">
  <Tooltip text="Notifications">
    <button
      bind:this={bell}
      type="button"
      class="bell"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      aria-haspopup="dialog"
      aria-expanded={open}
      onclick={toggle}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9M10 20a2 2 0 0 0 4 0" />
      </svg>
      {#if badge}<span class="badge" aria-hidden="true">{badge}</span>{/if}
    </button>
  </Tooltip>

  {#if open}
    <div class="scrim" role="presentation" onclick={hide}></div>
    <div
      bind:this={panel}
      class="panel"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      tabindex="-1"
      onkeydown={onPanelKey}
    >
      <div class="head">
        <h2>Notifications</h2>
        {#if items.some(i => i.dismissable)}
          <button type="button" class="mark-all" onclick={markAllRead}>Mark all read</button>
        {/if}
      </div>
      {#if items.length === 0}
        <p class="empty">You're all caught up</p>
      {:else}
        <ul>
          {#each items as item (item.id)}
            <li>
              <button
                type="button"
                class="item"
                class:unread={item.unread}
                onclick={() => markRead(item)}
              >
                <Icon name={item.source} size={24} />
                <span class="body">
                  <span class="title">{item.title}</span>
                  {#if item.text}<span class="text">{item.text}</span>{/if}
                  <span class="time">{relTime(item.at).text}</span>
                </span>
                {#if item.unread}<span class="dot" aria-label="Unread"></span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>

<style>
  .bell-root {
    position: relative;
  }
  .bell {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-dim);
  }
  .bell:hover,
  .bell[aria-expanded='true'] {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .bell:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .badge {
    position: absolute;
    top: 2px;
    right: 1px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: var(--radius-pill);
    background: var(--color-error);
    color: var(--color-on-accent);
    font-size: 10px;
    font-weight: var(--weight-heavy);
    line-height: 16px;
    text-align: center;
  }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: var(--z-popover);
    background: var(--color-scrim);
    backdrop-filter: blur(4px);
  }
  .panel {
    position: absolute;
    top: calc(100% + var(--space-2));
    right: 0;
    z-index: var(--z-popover);
    display: flex;
    flex-direction: column;
    width: min(380px, calc(100vw - 2 * var(--space-3)));
    max-height: 70vh;
    background: var(--color-surface);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    overflow: hidden;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--color-border);
  }
  h2 {
    margin: 0;
    font-size: var(--text-base);
  }
  .mark-all {
    padding: var(--space-1) var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--color-accent-dim);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
  }
  .empty {
    margin: 0;
    padding: var(--space-8) var(--space-4);
    text-align: center;
    color: var(--color-text-dim);
  }
  ul {
    margin: 0;
    padding: var(--space-1);
    overflow-y: auto;
    list-style: none;
  }
  .item {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
    width: 100%;
    padding: var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    text-align: left;
  }
  .item:hover,
  .item:focus-visible {
    background: var(--color-accent-soft);
    outline: none;
  }
  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .title {
    color: var(--color-text);
    font-weight: var(--weight-semibold);
  }
  .unread .title {
    font-weight: var(--weight-heavy);
  }
  .text {
    font-size: var(--text-sm);
  }
  .time {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  .dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    border-radius: 50%;
    background: var(--color-accent);
  }
  @media (max-width: 767px) {
    .bell-root {
      position: static;
    }
    .panel {
      position: fixed;
      top: 56px;
      right: var(--space-3);
      left: var(--space-3);
      width: auto;
    }
  }
</style>
