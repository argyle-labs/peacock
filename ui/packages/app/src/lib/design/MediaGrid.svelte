<script lang="ts">
  import MediaCard from './MediaCard.svelte';
  import type { MediaItem } from './types';

  let { items }: { items: MediaItem[] } = $props();
</script>

<div class="grid">
  {#each items as item (item.id)}<MediaCard {item} />{/each}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: var(--space-4);
  }
  @media (max-width: 767px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
