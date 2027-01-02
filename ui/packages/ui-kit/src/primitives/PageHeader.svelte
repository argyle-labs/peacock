<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description?: string | null | undefined;
    trailing?: Snippet;
  }
  let { title, description, trailing }: Props = $props();
</script>

<header class="page-header">
  <div class="page-heading">
    <h1>{title}</h1>
    {#if description}<p>{description}</p>{/if}
  </div>
  {#if trailing}<div class="page-trailing">{@render trailing()}</div>{/if}
</header>

<style>
  .page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3) var(--space-6);
  }
  .page-heading {
    flex: 1 1 20rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  h1 {
    margin: 0;
    color: var(--color-text);
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    line-height: 1.25;
  }
  p {
    max-width: 70ch;
    margin: var(--space-1) 0 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .page-trailing {
    flex: 0 1 20rem;
    min-width: 0;
  }
  @media (max-width: 767px) {
    .page-trailing {
      flex: 1 1 100%;
    }
  }
</style>
