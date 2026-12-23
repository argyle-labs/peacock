<script lang="ts">
  import type { Target, Tile } from '$lib/proposed/plan';
  import HealthBadge from './HealthBadge.svelte';

  let { tiles, hrefOf }: { tiles: Tile[]; hrefOf: (target: Target) => string } = $props();
</script>

<ul class="tiles">
  {#each tiles as tile (tile.label)}
    <li class="tile">
      <span class="label">{tile.label}</span>
      {#if tile.target}
        <a class="value" href={hrefOf(tile.target)}>{tile.value}</a>
      {:else}
        <span class="value">{tile.value}</span>
      {/if}
      {#if tile.health !== 'ok'}<HealthBadge health={tile.health} />{/if}
    </li>
  {/each}
</ul>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
    padding: var(--space-3);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
  }
  .label {
    color: var(--color-text-muted);
    font-size: var(--text-xs);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .value {
    font-weight: var(--weight-semibold);
    color: var(--color-text);
  }
</style>
