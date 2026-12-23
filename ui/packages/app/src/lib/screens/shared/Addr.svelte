<script lang="ts">
  import { masked, privacyOn } from '$lib/stores/privacy.svelte';

  let { value }: { value: string } = $props();

  const hidden = $derived(privacyOn());
</script>

<span class="addr" title={hidden ? 'Masked in privacy mode' : value}
  >{hidden ? masked(value) : value}</span
>

<style>
  .addr {
    font-family: var(--font-mono);
    font-size: 0.92em;
    overflow-wrap: anywhere;
  }
</style>
