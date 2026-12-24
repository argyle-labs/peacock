<script lang="ts">
  import { addrOf, privacyOn } from '$lib/stores/privacy.svelte';

  let { value }: { value: string } = $props();
</script>

<span class="addr" title={privacyOn() ? 'Masked in privacy mode' : value}>{addrOf(value)}</span>

<style>
  .addr {
    font-family: var(--font-mono);
    font-size: 0.92em;
    overflow-wrap: anywhere;
  }
</style>
