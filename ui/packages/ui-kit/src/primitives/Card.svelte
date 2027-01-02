<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    headingLevel?: 2 | 3;
    actions?: Snippet;
    children: Snippet;
  }
  let { title, headingLevel = 3, actions, children }: Props = $props();

  const headingId = $props.id();
</script>

<article class="card" aria-labelledby={headingId}>
  <header class="card-header">
    <svelte:element this={`h${headingLevel}`} id={headingId} class="card-title"
      >{title}</svelte:element
    >
    {#if actions}<div class="card-actions">{@render actions()}</div>{/if}
  </header>
  {@render children()}
</article>

<style>
  .card {
    min-width: 0;
    padding: var(--space-4);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    color: var(--color-text);
    overflow-wrap: anywhere;
  }
  .card-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .card-title {
    min-width: 0;
    margin: 0;
    font-size: var(--text-base);
  }
  .card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
