<script lang="ts" generics="T extends TileItem">
  import type { Snippet } from 'svelte';
  import type { TileItem } from '../types';
  import HealthBadge from './HealthBadge.svelte';

  let { tiles, value }: { tiles: T[]; value: Snippet<[T]> } = $props();
</script>

<ul class="tiles">
  {#each tiles as tile (tile.id)}
    <li class="tile">
      <span class="label">{tile.label}</span>
      {#if tile.href}
        <a class="value" href={tile.href}>{@render value(tile)}</a>
      {:else}
        <span class="value">{@render value(tile)}</span>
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
