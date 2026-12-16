<script lang="ts">
  import StatusBadge from './StatusBadge.svelte';
  import type { Status } from './types';

  interface Props {
    label: string;
    value: string | number;
    sub?: string;
    status?: Status;
    href?: string;
  }
  let { label, value, sub, status, href }: Props = $props();
</script>

<svelte:element this={href ? 'a' : 'div'} class="tile" {href}>
  <span class="label">{label}</span>
  <span class="value">{value}</span>
  {#if sub}<span class="sub">{sub}</span>{/if}
  {#if status}<StatusBadge {status} />{/if}
</svelte:element>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
    min-width: 0;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    color: var(--color-text);
    text-decoration: none;
  }
  a.tile:hover {
    border-color: var(--color-accent);
  }
  .label {
    font-size: var(--text-xs);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }
  .value {
    font-size: var(--text-xl);
    font-weight: var(--weight-semibold);
  }
  .sub {
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
</style>
