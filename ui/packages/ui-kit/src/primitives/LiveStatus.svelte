<script lang="ts">
  import Button from './Button.svelte';

  /** Says how current a view is. It floats at the bottom of a long page, so it
   * never moves what is being read. */
  interface Props {
    /** The view has lost its connection and may be out of date. */
    offline?: boolean;
    /** There are changes that showing would move the rows around. */
    updated?: boolean;
    onshow: () => void;
    /** What just changed, for screen readers; a new object is announced again. */
    news?: { text: string } | null;
  }
  let { offline = false, updated = false, onshow, news = null }: Props = $props();

  let region = $state<HTMLElement>();

  function show() {
    region?.focus();
    onshow();
  }
</script>

<div class="live-status" role="status" tabindex="-1" bind:this={region}>
  {#if offline}<span class="offline">Not live</span>{/if}
  {#if updated}<Button onclick={show}>Updated, show changes</Button>{/if}
  {#key news}<span class="visually-hidden">{news?.text}</span>{/key}
</div>

<style>
  .live-status {
    position: sticky;
    bottom: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    pointer-events: none;
  }
  .live-status:focus {
    outline: none;
  }
  .live-status > :global(:not(.visually-hidden)) {
    margin-top: var(--space-4);
    box-shadow: var(--shadow-lg);
    pointer-events: auto;
  }
  .offline {
    padding: var(--space-1) var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
