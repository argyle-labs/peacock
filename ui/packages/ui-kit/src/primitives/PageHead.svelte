<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HealthLevel } from '../types';
  import HealthBadge from './HealthBadge.svelte';

  let {
    title,
    subtitle,
    health,
    headline,
    headlineHref,
    actions,
  }: {
    title: Snippet;
    subtitle?: Snippet | undefined;
    health: HealthLevel;
    headline: Snippet;
    headlineHref?: string | null | undefined;
    actions?: Snippet | undefined;
  } = $props();
</script>

<header class="head">
  <div class="text">
    <h1>{@render title()}</h1>
    {#if subtitle}<p class="subtitle">{@render subtitle()}</p>{/if}
    <p class="headline">
      <HealthBadge {health} />
      {#if headlineHref}
        <a href={headlineHref}>{@render headline()}</a>
      {:else}
        <span>{@render headline()}</span>
      {/if}
    </p>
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
  .headline a {
    color: var(--color-accent);
    font-weight: var(--weight-medium);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
