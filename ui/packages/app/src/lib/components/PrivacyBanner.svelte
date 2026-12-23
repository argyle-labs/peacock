<script lang="ts">
  import { privacyOn, setPrivacy } from '$lib/stores/privacy.svelte';
</script>

{#if privacyOn()}
  <div class="banner">
    <span role="status">Privacy mode: addresses are masked for screenshots.</span>
    <button
      type="button"
      onclick={() => {
        setPrivacy(false);
      }}>Turn off</button
    >
  </div>
{/if}

<style>
  .banner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    padding: var(--space-1) var(--space-3);
    background: var(--color-accent);
    color: var(--color-bg);
    font-size: var(--text-xs);
    font-weight: var(--weight-semibold);
  }
  button {
    background: transparent;
    border: 1px solid currentColor;
    border-radius: var(--radius-sm);
    color: inherit;
    font: inherit;
    padding: 0 var(--space-2);
    cursor: pointer;
  }
</style>
