<script lang="ts">
  import type { MediaItem } from './types';

  let { item }: { item: MediaItem } = $props();
</script>

<figure class="card">
  <div class="art" style:--hue={item.hue}>
    <span>{item.title.slice(0, 1)}</span>
    {#if item.progress !== null}
      <span class="progress" style:width={`${String(item.progress)}%`}></span>
    {/if}
  </div>
  <figcaption>
    <strong>{item.title}</strong>
    <small>{item.year} · {item.library}</small>
  </figcaption>
</figure>

<style>
  .card {
    margin: 0;
    min-width: 0;
  }
  .art {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: var(--radius-lg);
    background: linear-gradient(
      135deg,
      hsl(var(--hue) 55% 45%),
      hsl(calc(var(--hue) + 40) 60% 30%)
    );
    box-shadow: var(--shadow-poster);
    overflow: hidden;
    color: var(--color-on-ink);
    font-size: var(--text-2xl);
    font-weight: var(--weight-heavy);
  }
  .progress {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 4px;
    background: var(--color-accent);
  }
  figcaption {
    display: flex;
    flex-direction: column;
    margin-top: var(--space-2);
    min-width: 0;
  }
  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
</style>
