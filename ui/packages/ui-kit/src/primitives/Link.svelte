<script lang="ts">
  import type { Snippet } from 'svelte';

  let { href, children }: { href: string; children: Snippet } = $props();
</script>

<a class="link" {href}>{@render children()}</a>

<style>
  .link {
    display: inline-block;
    max-width: 100%;
    min-width: var(--tap-min);
    padding-block: max(0px, (var(--tap-min) - 1lh) / 2);
    color: var(--color-accent);
    font-weight: var(--weight-medium);
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
    text-underline-offset: 3px;
    overflow-wrap: break-word;
  }
  .link:hover {
    text-decoration-color: currentColor;
  }
</style>
