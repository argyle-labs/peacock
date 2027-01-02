<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description?: string | undefined;
    action?: Snippet;
  }
  let { title, description, action }: Props = $props();
</script>

<div class="empty-state">
  <p class="empty-title">{title}</p>
  {#if description}<p class="empty-description">{description}</p>{/if}
  {@render action?.()}
</div>

<style>
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-8) var(--space-4);
    text-align: center;
    overflow-wrap: anywhere;
  }
  p {
    max-width: 100%;
    margin: 0;
  }
  .empty-title {
    color: var(--color-text);
    font-weight: var(--weight-semibold);
  }
  .empty-description {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
