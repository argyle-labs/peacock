<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    trailing,
    children,
  }: { title?: string | undefined; trailing?: Snippet | undefined; children: Snippet } = $props();
</script>

<section class="card">
  {#if title !== undefined || trailing !== undefined}
    <div class="top">
      {#if title}<h2>{title}</h2>{/if}
      {#if trailing}<div class="trailing">{@render trailing()}</div>{/if}
    </div>
  {/if}
  {@render children()}
</section>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    min-width: 0;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  h2 {
    margin: 0;
    font-size: var(--text-base);
  }
  .trailing {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
