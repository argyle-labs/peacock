<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Health } from '$lib/proposed/plan';
  import HealthBadge from './HealthBadge.svelte';

  let {
    title,
    subtitle,
    health,
    headline,
    actions,
  }: {
    title: string;
    subtitle?: string | undefined;
    health: Health;
    headline: string;
    actions?: Snippet | undefined;
  } = $props();
</script>

<header class="head">
  <div class="text">
    <h1>{title}</h1>
    {#if subtitle}<p class="subtitle">{subtitle}</p>{/if}
    <p class="headline"><HealthBadge {health} /><span>{headline}</span></p>
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
  }
  h1 {
    margin: 0;
    font-size: var(--text-xl);
  }
  .subtitle {
    margin: var(--space-1) 0 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
  .headline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: var(--space-2) 0 0;
    font-size: var(--text-sm);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
