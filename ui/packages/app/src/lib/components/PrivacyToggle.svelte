<script lang="ts">
  import { EyeOffIcon, Tooltip } from '@peacock/ui-kit';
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
    <EyeOffIcon size={18} />
  </button>
</Tooltip>

<style>
  .toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-dim);
  }
  .toggle:hover {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .toggle:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .on,
  .on:hover {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
  }
</style>
