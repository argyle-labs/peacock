<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { afterNavigate } from '$app/navigation';
  import { closeOverlays, overlayGeneration } from '$lib/stores/overlays.svelte';
  import { motionMs } from '$lib/utils/motion';
  import { isPhone } from '$lib/utils/viewport.svelte';
  import { Icon, Tooltip } from '@peacock/ui-kit';
  import {
    actionComplete,
    actionDismiss,
    actionList,
    notifyList,
    notifyUpdate,
  } from '$lib/client/sdk.gen';
  import { unwrap } from '$lib/stores/runTool';
  import { relTime } from '$lib/utils/format';
  import { errorMessage } from '$lib/utils/error';
  import { createPoller } from '$lib/utils/polling';
  import { displayText, mutationsLocked, READ_ONLY_MESSAGE } from '$lib/privacy/privacy.svelte';
  import NotificationDetail from '$lib/components/NotificationDetail.svelte';
  import {
    approvalId,
    badgeLabel,
    fromApprovals,
    fromNotifications,
    newestFirst,
    unreadCount,
    type FeedAction,
    type FeedItem,
  } from '$lib/notificationFeed';

  let { admin }: { admin: boolean } = $props();

  const SEEN_KEY = 'orca-seen-approvals';
  const RETIRED_HIDDEN_KEY = 'orca-hidden-approvals';
  const POLL_MS = 30_000;

  let items = $state<FeedItem[]>([]);
  let loadError = $state('');
  let approvalsError = $state('');
  let listError = $state('');
  let open = $state(false);
  let detail = $state<FeedItem | null>(null);
  let bell: HTMLButtonElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();
  let latestLoad = 0;
  let seen = new Set<string>(readIds(SEEN_KEY));

  const unread = $derived(unreadCount(items));
  const badge = $derived(badgeLabel(unread));
  const locked = $derived(mutationsLocked());

  function readIds(key: string): string[] {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  }

  function writeIds(key: string, ids: Set<string>): boolean {
    try {
      localStorage.setItem(key, JSON.stringify([...ids]));
      return true;
    } catch {
      return false;
    }
  }

  function markSeen(ids: string[]) {
    seen = new Set([...seen, ...ids]);
    if (!writeIds(SEEN_KEY, seen)) return;
    items = items.map(i =>
      i.kind === 'approval' && seen.has(approvalId(i)) ? { ...i, unread: false } : i,
    );
  }

  async function load() {
    const ticket = ++latestLoad;
    const [notes, approvals] = await Promise.allSettled([
      unwrap(notifyList({ body: { state: 'active', limit: 50 } })),
      admin ? unwrap(actionList({ body: { state: 'pending' } })) : Promise.resolve({ items: [] }),
    ]);
    if (ticket !== latestLoad) return;
    loadError = notes.status === 'rejected' ? displayText(errorMessage(notes.reason)) : '';
    approvalsError =
      approvals.status === 'rejected' ? displayText(errorMessage(approvals.reason)) : '';
    items = newestFirst([
      ...(notes.status === 'fulfilled' ? fromNotifications(notes.value.notifications) : []),
      ...(approvals.status === 'fulfilled' ? fromApprovals(approvals.value.items, seen) : []),
    ]);
  }

  function forgetRetiredHiddenApprovals() {
    try {
      localStorage.removeItem(RETIRED_HIDDEN_KEY);
    } catch {
      return;
    }
  }

  onMount(() => {
    forgetRetiredHiddenApprovals();
    const poller = createPoller({ fn: load, intervalMs: POLL_MS });
    poller.start();
    return poller.stop;
  });

  function remove(item: FeedItem) {
    items = items.filter(i => i.id !== item.id);
  }

  async function dismiss(item: FeedItem): Promise<string | null> {
    if (!item.dismissable) return null;
    try {
      await unwrap(notifyUpdate({ body: { action: 'dismiss', key: item.id } }));
      remove(item);
      if (detail?.id === item.id) closeDetail();
      return null;
    } catch (e) {
      return displayText(errorMessage(e));
    }
  }

  async function dismissFromList(item: FeedItem) {
    listError = (await dismiss(item)) ?? '';
  }

  async function runAction(item: FeedItem, action: FeedAction): Promise<string> {
    const id = approvalId(item);
    if (action.id === 'deny') {
      await unwrap(actionDismiss({ body: { id } }));
      remove(item);
      return 'Denied.';
    }
    const out = await unwrap(actionComplete({ body: { id } }));
    if (out.item.state === 'completed') {
      remove(item);
      return 'Approved and done.';
    }
    return out.item.outcome ?? `Approved. Now ${out.item.state}.`;
  }

  async function markAllRead() {
    markSeen(items.filter(i => i.kind === 'approval').map(approvalId));
    const errors = await Promise.all(
      items.filter(i => i.kind === 'notification' && i.dismissable).map(dismiss),
    );
    listError = errors.find(e => e !== null) ?? '';
    await tick();
    focusables()[0]?.focus();
  }

  function toggle() {
    if (open) hide();
    else void show();
  }

  let seenGeneration = overlayGeneration();
  $effect(() => {
    const now = overlayGeneration();
    if (now === seenGeneration) return;
    seenGeneration = now;
    open = false;
    detail = null;
  });

  afterNavigate(() => {
    open = false;
    detail = null;
  });

  async function show() {
    closeOverlays();
    seenGeneration = overlayGeneration();
    detail = null;
    open = true;
    void load();
    await tick();
    (panel?.querySelector<HTMLElement>('.item') ?? focusables()[0])?.focus();
  }

  function hide() {
    open = false;
    bell?.focus();
  }

  function openDetail(item: FeedItem) {
    if (item.kind === 'approval') markSeen([approvalId(item)]);
    open = false;
    detail = item;
  }

  function closeDetail() {
    detail = null;
    bell?.focus();
  }

  function closeOnEscape(e: KeyboardEvent) {
    if (open && !detail && e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      hide();
    }
  }

  function focusables(): HTMLElement[] {
    return panel ? [...panel.querySelectorAll<HTMLElement>('button:not([disabled])')] : [];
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
    <div
      class="scrim"
      role="presentation"
      transition:fade={{ duration: motionMs(150) }}
      onclick={hide}
    ></div>
    <div
      transition:fly={{ y: isPhone() ? 32 : -8, duration: motionMs(200) }}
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
        {#if items.some(i => i.unread)}
          <Tooltip text={locked ? READ_ONLY_MESSAGE : 'Mark all read'}>
            <button type="button" class="mark-all" disabled={locked} onclick={markAllRead}>
              Mark all read
            </button>
          </Tooltip>
        {/if}
      </div>
      {#if listError}<p class="error" role="alert">{listError}</p>{/if}
      {#if approvalsError}
        <p class="error" role="alert">Couldn't load approvals: {approvalsError}</p>
      {/if}
      {#if loadError}
        <p class="error" role="alert">Couldn't load notifications: {loadError}</p>
      {:else if items.length === 0}
        <p class="empty">You're all caught up</p>
      {/if}
      {#if items.length > 0}
        <ul>
          {#each items as item (item.id)}
            <li class:unread={item.unread}>
              <button
                type="button"
                class="item"
                onclick={() => {
                  openDetail(item);
                }}
              >
                <Icon name={item.source} size={24} />
                <span class="body">
                  <span class="title">{item.title}</span>
                  {#if item.text}<span class="text">{item.text}</span>{/if}
                  <span class="time">{relTime(item.at).text}</span>
                </span>
              </button>
              {#if item.unread}<span class="dot" role="img" aria-label="Unread"></span>{/if}
              {#if item.dismissable}
                <Tooltip text={locked ? READ_ONLY_MESSAGE : 'Dismiss'}>
                  <button
                    type="button"
                    class="dismiss"
                    aria-label="Dismiss {item.title}"
                    disabled={locked}
                    onclick={() => {
                      void dismissFromList(item);
                    }}>×</button
                  >
                </Tooltip>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>

{#if detail}
  <NotificationDetail
    item={detail}
    {locked}
    lockedReason={READ_ONLY_MESSAGE}
    onclose={closeDetail}
    ondismiss={dismiss}
    onaction={runAction}
  />
{/if}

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
    inset: var(--nav-height) 0 0 0;
    z-index: var(--z-popover);
    background: var(--color-scrim);
    backdrop-filter: blur(4px);
  }
  .panel {
    position: fixed;
    top: calc(var(--nav-height) + var(--space-2));
    right: var(--space-3);
    z-index: var(--z-popover);
    display: flex;
    flex-direction: column;
    width: min(400px, calc(100vw - 2 * var(--space-3)));
    max-height: calc(100vh - var(--nav-height) - var(--space-6));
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
  .mark-all:disabled,
  .dismiss:disabled {
    opacity: var(--opacity-disabled);
  }
  .empty,
  .error {
    margin: 0;
    padding: var(--space-8) var(--space-4);
    text-align: center;
    color: var(--color-text-dim);
  }
  .error {
    padding: var(--space-3) var(--space-4);
    color: var(--color-danger-text);
  }
  ul {
    margin: 0;
    padding: var(--space-1);
    overflow-y: auto;
    list-style: none;
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: var(--space-1);
    border-radius: var(--radius-md);
  }
  li:hover {
    background: var(--color-accent-soft);
  }
  .item {
    display: flex;
    flex: 1;
    gap: var(--space-3);
    align-items: flex-start;
    min-width: 0;
    padding: var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    text-align: left;
  }
  .item:focus-visible,
  .dismiss:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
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
    margin-top: 18px;
    border-radius: 50%;
    background: var(--color-accent);
  }
  .dismiss {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    margin: var(--space-2) var(--space-1) 0 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-dim);
    font-size: 1.1rem;
  }
  .dismiss:hover {
    background: var(--color-surface-2);
    color: var(--color-text);
  }
  @media (max-width: 767px) {
    .scrim {
      bottom: var(--tabbar-height);
    }
    .panel {
      top: auto;
      right: var(--space-3);
      bottom: calc(var(--tabbar-height) + var(--space-2));
      left: var(--space-3);
      width: auto;
      max-height: calc(100vh - var(--nav-height) - var(--tabbar-height) - var(--space-4));
    }
  }
</style>
