<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title?: string;
    count?: number;
    actions?: Snippet;
    children: Snippet;
  }
  let { title, count, actions, children }: Props = $props();
</script>

<section class="card" aria-label={title}>
  {#if title}
    <header class="head">
      <h2 class="title">{title}</h2>
      {#if count !== undefined}<span class="count">{count}</span>{/if}
      {#if actions}<span class="actions">{@render actions()}</span>{/if}
    </header>
  {/if}
  {@render children()}
</section>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 18px 20px;
    border-radius: var(--radius-xl);
    background: var(--color-surface);
    box-shadow:
      0 0 0 1.5px var(--color-border),
      var(--shadow-md);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .title {
    margin: 0;
    font-size: var(--text-xs);
    font-weight: var(--weight-heavy);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-heading);
  }
  .count {
    padding: 1px 7px;
    border-radius: var(--radius-pill);
    font-size: 11px;
    font-weight: var(--weight-heavy);
    background: var(--color-count-bg);
    color: var(--color-heading);
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    margin-left: auto;
  }
</style>
