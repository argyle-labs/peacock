<script lang="ts">
  import { Tooltip } from '@peacock/ui-kit';
  import { isPrivacyOn, setPrivacy } from '$lib/privacy/privacy.svelte';

  const on = $derived(isPrivacyOn());
</script>

<Tooltip text="Privacy {on ? 'on' : 'off'}">
  <button
    type="button"
    class="toggle"
    class:on
    role="switch"
    aria-checked={on}
    aria-label="Privacy"
    onclick={() => {
      setPrivacy(!on);
    }}
  >
    <span aria-hidden="true">🕶</span> <span class="text">Privacy {on ? 'on' : 'off'}</span>
  </button>
</Tooltip>

<style>
  .toggle {
    padding: 7px 14px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-ink);
    color: var(--color-on-ink);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    white-space: nowrap;
  }
  @media (max-width: 767px) {
    .text {
      display: none;
    }
  }
  .on {
    background: var(--gradient-primary);
    box-shadow: var(--shadow-primary);
  }
</style>
