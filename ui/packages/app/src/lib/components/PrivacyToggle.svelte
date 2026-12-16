<script lang="ts">
  import { isPrivacyOn, setPrivacy } from '$lib/privacy/privacy.svelte';

  const on = $derived(isPrivacyOn());
</script>

<button
  type="button"
  class="toggle"
  class:on
  role="switch"
  aria-checked={on}
  onclick={() => {
    setPrivacy(!on);
  }}
>
  🕶 Privacy {on ? 'on' : 'off'}
</button>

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
  .on {
    background: var(--gradient-primary);
    box-shadow: var(--shadow-primary);
  }
</style>
