<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Target } from '$lib/proposed/plan';
  import { hrefOf } from '$lib/proposed/targets';

  let {
    target,
    class: className,
    active = false,
    onclick,
    onmouseenter,
    children,
  }: {
    target: Target;
    class: string;
    active?: boolean;
    onclick?: () => void;
    onmouseenter?: () => void;
    children: Snippet;
  } = $props();
</script>

<a
  class={className}
  class:active
  href={hrefOf(target)}
  {onclick}
  {onmouseenter}
  data-sveltekit-noscroll>{@render children()}</a
>
