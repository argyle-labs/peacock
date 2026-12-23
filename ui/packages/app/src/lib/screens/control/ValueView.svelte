<script lang="ts">
  import { humanize } from '$lib/control/catalog';
  import { isRecord } from '$lib/control/form';
  import ValueView from './ValueView.svelte';

  let { value, depth = 0 }: { value: unknown; depth?: number } = $props();

  const scalar = (v: unknown): string => {
    if (v === null || v === undefined) return '—';
    if (typeof v === 'string') return v === '' ? '""' : v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    return JSON.stringify(v);
  };
</script>

{#if Array.isArray(value)}
  {#if value.length === 0}
    <span class="dim">empty list</span>
  {:else if depth > 4}
    <code>{JSON.stringify(value)}</code>
  {:else}
    <ol class="list">
      {#each value as item, i (i)}
        <li><ValueView value={item} depth={depth + 1} /></li>
      {/each}
    </ol>
  {/if}
{:else if isRecord(value)}
  {#if Object.keys(value).length === 0}
    <span class="dim">empty</span>
  {:else if depth > 4}
    <code>{JSON.stringify(value)}</code>
  {:else}
    <dl class="record">
      {#each Object.entries(value) as [key, item] (key)}
        <dt>{humanize(key)}</dt>
        <dd><ValueView value={item} depth={depth + 1} /></dd>
      {/each}
    </dl>
  {/if}
{:else}
  <span class="scalar">{scalar(value)}</span>
{/if}

<style>
  .list {
    margin: 0;
    padding-left: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .record {
    margin: 0;
    display: grid;
    grid-template-columns: minmax(90px, max-content) 1fr;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
  }
  dt {
    color: var(--color-text-dim);
  }
  dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .scalar,
  code {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
