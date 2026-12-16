<script lang="ts">
  import { isPrivacyOn, setPrivacy } from '$lib/privacy/privacy.svelte';
</script>

{#if isPrivacyOn()}
  <div class="banner" role="status">
    <strong><span aria-hidden="true">🕶</span> Privacy mode on</strong>
    <span class="detail">
      Addresses masked · names replaced with stable aliases · people shown as user 1, 2, 3 · changes
      disabled
    </span>
    <button
      type="button"
      class="off"
      onclick={() => {
        setPrivacy(false);
      }}>Turn off</button
    >
  </div>
{/if}

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    padding: 10px 16px;
    background: var(--gradient-ink);
    color: var(--color-on-ink);
    font-size: var(--text-sm);
  }
  .detail {
    flex: 1;
    min-width: 0;
    color: var(--color-on-ink-muted);
  }
  .off {
    padding: 5px 12px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-on-ink);
    color: var(--color-ink);
    font: inherit;
    font-weight: var(--weight-heavy);
  }
</style>
