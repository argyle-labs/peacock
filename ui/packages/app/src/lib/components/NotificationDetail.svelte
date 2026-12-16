<script lang="ts">
  import { tick } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { motionMs } from '$lib/utils/motion';
  import { resolve } from '$app/paths';
  import type { Pathname } from '$app/types';
  import { Icon, Tooltip } from '@peacock/ui-kit';
  import { relTime } from '$lib/utils/format';
  import {
    actionsFor,
    isInternalLink,
    type FeedAction,
    type FeedItem,
  } from '$lib/notificationFeed';

  interface Props {
    item: FeedItem;
    locked: boolean;
    lockedReason: string;
    onclose: () => void;
    ondismiss: (item: FeedItem) => Promise<string | null>;
    onaction: (item: FeedItem, action: FeedAction) => Promise<string>;
  }
  let { item, locked, lockedReason, onclose, ondismiss, onaction }: Props = $props();

  let panel: HTMLElement | undefined = $state();
  let confirming = $state<FeedAction | null>(null);
  let busy = $state(false);
  let result = $state('');
  let failed = $state(false);
  const actions = $derived(actionsFor(item));
  const phone = matchMedia('(max-width: 767px)').matches;
  const external = $derived(item.link !== null && /^https?:\/\//.test(item.link));
  const status = $derived(statusOf(item.severity));
  const NOT_YET = 'orca does not provide this yet';

  $effect(() => {
    void tick().then(() => panel?.focus());
  });

  function focusables(): HTMLElement[] {
    return panel ? [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')] : [];
  }

  function closeOnEscape(e: KeyboardEvent) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    onclose();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const all = focusables();
    if (all.length === 0) {
      e.preventDefault();
      return;
    }
    const at = all.indexOf(document.activeElement as HTMLElement);
    const edge = e.shiftKey ? 0 : all.length - 1;
    if (at === edge || at === -1) {
      e.preventDefault();
      all[e.shiftKey ? all.length - 1 : 0]?.focus();
    }
  }

  async function run(action: FeedAction) {
    if (action.destructive && confirming !== action) {
      confirming = action;
      return;
    }
    confirming = null;
    busy = true;
    try {
      result = await onaction(item, action);
      failed = false;
    } catch (e) {
      result = e instanceof Error ? e.message : String(e);
      failed = true;
    } finally {
      busy = false;
    }
  }

  const DETAIL_ROWS = ['System', 'Share', 'Error', 'Affects'];

  function statusOf(severity: string): string {
    if (severity === 'error' || severity === 'critical') return 'Failed';
    if (severity === 'warn') return 'Warning';
    return 'Info';
  }

  async function dismiss() {
    busy = true;
    const error = await ondismiss(item);
    busy = false;
    if (error) {
      result = error;
      failed = true;
    }
  }
</script>

<svelte:window onkeydown={closeOnEscape} />

<div
  class="scrim"
  role="presentation"
  transition:fade={{ duration: motionMs(150) }}
  onclick={onclose}
></div>
<div
  transition:fly={phone ? { y: 48, duration: motionMs(220) } : { x: 48, duration: motionMs(220) }}
  bind:this={panel}
  class="detail"
  role="dialog"
  aria-modal="true"
  aria-labelledby="notification-detail-title"
  tabindex="-1"
  onkeydown={onKey}
>
  <div class="head">
    <Icon name={item.source} size={28} />
    <div class="head-text">
      <span class="status {status.toLowerCase()}">{status}</span>
      <h2 id="notification-detail-title">{item.title}</h2>
      <span class="meta">
        {item.source} · {relTime(item.at).text} · {new Date(item.at).toLocaleString()}
      </span>
    </div>
    <Tooltip text="Close">
      <button type="button" class="close" aria-label="Close" onclick={onclose}>×</button>
    </Tooltip>
  </div>

  <div class="body">
    {#if item.text}<p class="text">{item.text}</p>{/if}
    <dl class="rows">
      {#each DETAIL_ROWS as row (row)}
        <dt>{row}</dt>
        <dd class="empty" title={NOT_YET}>—</dd>
      {/each}
      {#if item.kind === 'notification'}
        <dt>Fix available</dt>
        {#if item.fixAction}<dd>{item.fixAction}</dd>{:else}<dd class="empty">—</dd>{/if}
      {/if}
    </dl>
    <h3 class="section">Related</h3>
    {#if item.link}
      {#if isInternalLink(item.link)}
        <a class="related" href={resolve(item.link as Pathname)} onclick={onclose}
          >Open related page</a
        >
      {:else if external}
        <a class="related" href={item.link} target="_blank" rel="external noreferrer"
          >Open in {item.source}</a
        >
      {:else}
        <p class="meta">Reference: {item.link}</p>
      {/if}
    {:else}
      <p class="meta">Nothing related.</p>
    {/if}

    {#if confirming}
      <div class="confirm" role="alert">
        <p>{confirming.label} this request? This cannot be undone.</p>
        <div class="buttons">
          <button
            type="button"
            class="danger"
            disabled={busy}
            onclick={() => confirming && run(confirming)}
          >
            Yes, {confirming.label.toLowerCase()}
          </button>
          <button type="button" class="plain" onclick={() => (confirming = null)}>Cancel</button>
        </div>
      </div>
    {/if}

    {#if result}
      <p class="result" class:failed role="status">{result}</p>
    {/if}
  </div>

  <footer class="buttons">
    {#each actions as action (action.id)}
      <Tooltip text={locked ? lockedReason : action.label}>
        <button
          type="button"
          class={action.destructive ? 'danger' : 'primary'}
          disabled={locked || busy}
          onclick={() => run(action)}
        >
          {action.label}
        </button>
      </Tooltip>
    {/each}
    {#if item.kind === 'notification'}
      <Tooltip text={NOT_YET}>
        <button type="button" class="plain" disabled>Snooze 1 day</button>
      </Tooltip>
      {#if item.fixUrl}
        <a class="plain" href={item.fixUrl} target="_blank" rel="external noreferrer">Review plan</a
        >
      {:else}
        <Tooltip text={NOT_YET}>
          <button type="button" class="plain" disabled>Review plan</button>
        </Tooltip>
      {/if}
      <Tooltip text={NOT_YET}>
        <button type="button" class="primary" disabled>Apply fix</button>
      </Tooltip>
    {/if}
    {#if item.dismissable}
      <Tooltip text={locked ? lockedReason : 'Dismiss'}>
        <button type="button" class="plain" disabled={locked || busy} onclick={dismiss}>
          Dismiss
        </button>
      </Tooltip>
    {/if}
  </footer>
</div>

<style>
  .scrim {
    position: fixed;
    inset: var(--nav-height) 0 0 0;
    z-index: var(--z-modal);
    background: var(--color-scrim);
    backdrop-filter: blur(4px);
  }
  .detail {
    position: fixed;
    top: var(--nav-height);
    right: 0;
    bottom: 0;
    z-index: var(--z-modal);
    display: flex;
    flex-direction: column;
    width: min(440px, 100vw);
    background: var(--color-surface);
    border-left: 1px solid var(--color-border-strong);
    box-shadow: var(--shadow-lg);
    outline: none;
  }
  .head {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
    padding: var(--space-4);
    border-bottom: 1px solid var(--color-border);
  }
  .head-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0;
    font-size: var(--text-lg);
  }
  .meta {
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  .close {
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-dim);
    font-size: 1.25rem;
  }
  .close:hover {
    background: var(--color-accent-soft);
  }
  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    overflow-y: auto;
    overflow-wrap: anywhere;
  }
  .status {
    display: inline-block;
    padding: 0 var(--space-2);
    border-radius: var(--radius-pill);
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
    background: var(--color-accent-soft);
    color: var(--color-info);
  }
  .status.failed {
    background: var(--color-danger-soft);
    color: var(--color-danger-text);
  }
  .status.warning {
    color: var(--color-warning);
  }
  .rows {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    font-size: var(--text-sm);
  }
  dt {
    color: var(--color-text-dim);
  }
  dd {
    margin: 0;
    color: var(--color-text);
  }
  dd.empty {
    color: var(--color-text-faint);
  }
  .section {
    margin: var(--space-2) 0 0;
    font-size: var(--text-xs);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }
  .text {
    margin: 0;
    color: var(--color-text-muted);
    white-space: pre-wrap;
  }
  .related {
    font-weight: var(--weight-semibold);
  }
  .confirm {
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--color-danger-soft);
    color: var(--color-danger-text);
  }
  .confirm p {
    margin: 0 0 var(--space-2);
  }
  .result {
    margin: 0;
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--color-accent-soft);
  }
  .result.failed {
    background: var(--color-danger-soft);
    color: var(--color-danger-text);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  footer.buttons {
    padding: var(--space-4);
    border-top: 1px solid var(--color-border);
  }
  .primary,
  .danger,
  .plain {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
    padding: var(--space-2) var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    font: inherit;
    font-weight: var(--weight-semibold);
  }
  .primary {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
  }
  .danger {
    background: var(--color-error);
    color: var(--color-on-accent);
  }
  .plain {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  button:disabled {
    opacity: var(--opacity-disabled);
  }
  @media (max-width: 767px) {
    .scrim {
      bottom: var(--tabbar-height);
    }
    .detail {
      top: auto;
      bottom: var(--tabbar-height);
      max-height: calc(100vh - var(--nav-height) - var(--tabbar-height));
      border-left: 0;
      border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    }
  }
</style>
