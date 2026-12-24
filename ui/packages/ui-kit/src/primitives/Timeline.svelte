<script lang="ts" generics="T extends TimelineItem">
  import type { Snippet } from 'svelte';
  import type { TimelineItem } from '../types';
  import Badge from './Badge.svelte';

  let { items, title, body }: { items: T[]; title: Snippet<[T]>; body: Snippet<[T]> } = $props();
</script>

<ol class="timeline">
  {#each items as item (item.id)}
    <li>
      <span class="when">{item.when}</span>
      <div class="what">
        <div class="title">
          <Badge tone={item.tone}>{item.label}</Badge>
          <span>{@render title(item)}</span>
        </div>
        <p class="body">{@render body(item)}</p>
      </div>
    </li>
  {/each}
</ol>

<style>
  .timeline {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    border-left: 2px solid var(--color-border);
  }
  li {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: var(--space-2);
    padding-left: var(--space-3);
  }
  .when {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    padding-top: 2px;
  }
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font-weight: var(--weight-medium);
    font-size: var(--text-sm);
  }
  .body {
    margin: var(--space-1) 0 0;
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
</style>
