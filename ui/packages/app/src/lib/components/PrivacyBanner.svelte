<script lang="ts">
  import { EyeOffIcon } from '@peacock/ui-kit';
  import {
    isPrivacyOn,
    privacyOffPending,
    privacyOffStuck,
    setPrivacy,
  } from '$lib/privacy/privacy.svelte';

  let { canTurnOff }: { canTurnOff: boolean } = $props();
</script>

{#if isPrivacyOn()}
  <div class="banner" role="status">
    <div class="inner">
      <p class="text">
        <strong><EyeOffIcon size={14} /> Privacy mode on</strong>
        <span class="detail">
          Addresses masked · names replaced with stable aliases · people shown as user 1, 2, 3 ·
          changes disabled
        </span>
      </p>
      {#if privacyOffStuck()}
        <p class="stuck">Privacy could not be turned off in this browser</p>
      {:else if privacyOffPending()}
        <button
          type="button"
          class="off"
          onclick={() => {
            location.reload();
          }}>Reload to finish turning privacy off</button
        >
      {:else if canTurnOff}
        <button
          type="button"
          class="off"
          onclick={() => {
            setPrivacy(false);
          }}>Turn off</button
        >
      {/if}
    </div>
  </div>
{/if}

<style>
  .banner {
    background: var(--gradient-ink);
    color: var(--color-on-ink);
    font-size: var(--text-sm);
  }
  .inner {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    max-width: var(--content-max);
    margin: 0 auto;
    padding: var(--space-2) var(--gutter);
  }
  .text {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }
  strong {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    margin-right: var(--space-2);
  }
  .detail {
    color: var(--color-on-ink-muted);
  }
  .stuck {
    flex-shrink: 0;
    margin: 0;
    font-weight: var(--weight-heavy);
  }
  .off {
    flex-shrink: 0;
    padding: 5px 12px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-on-ink);
    color: var(--color-ink);
    font: inherit;
    font-weight: var(--weight-heavy);
    white-space: nowrap;
  }
</style>
