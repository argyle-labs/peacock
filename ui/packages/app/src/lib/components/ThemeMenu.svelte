<script lang="ts">
  import { MoonIcon, Popover, SunIcon } from '@peacock/ui-kit';
  import {
    MODE_PREFERENCES,
    FONT_SIZES,
    getMode,
    getModePreference,
    setModePreference,
    getFontSize,
    setFontSize,
  } from '$lib/stores/theme.svelte';

  let open = $state(false);

  const mode = $derived(getMode());
  const preference = $derived(getModePreference());
  const fontSize = $derived(getFontSize());
  const preferenceLabel = $derived(
    MODE_PREFERENCES.find(m => m.id === preference)?.label ?? 'System',
  );
</script>

<Popover bind:open align="end" width={220}>
  {#snippet trigger()}
    <button
      class="trigger"
      onclick={() => (open = !open)}
      aria-label="Appearance: {preferenceLabel}"
      title="Appearance: {preferenceLabel}"
    >
      {#if mode === 'dark'}<MoonIcon />{:else}<SunIcon />{/if}
      <span class="trigger-text">{preferenceLabel}</span>
    </button>
  {/snippet}

  <div class="menu">
    <div class="section">
      <div class="label">Mode</div>
      <div class="seg">
        {#each MODE_PREFERENCES as m (m.id)}
          <button
            class="seg-btn {preference === m.id ? 'active' : ''}"
            onclick={() => {
              setModePreference(m.id);
            }}
            aria-pressed={preference === m.id}
          >
            {m.label}
          </button>
        {/each}
      </div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="label">Font size</div>
      <div class="seg">
        {#each FONT_SIZES as f (f.id)}
          <button
            class="seg-btn {fontSize === f.id ? 'active' : ''}"
            onclick={() => {
              setFontSize(f.id);
            }}
            aria-pressed={fontSize === f.id}
            title={f.label}
          >
            {f.symbol}
          </button>
        {/each}
      </div>
    </div>
  </div>
</Popover>

<style>
  .trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 12px;
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    background: var(--color-accent-soft);
    color: var(--color-accent-dim);
    border: 0;
    border-radius: var(--radius-md);
    cursor: pointer;
  }
  @media (max-width: 767px) {
    .trigger {
      width: 36px;
      padding: 0;
    }
    .trigger-text {
      display: none;
    }
  }
  .trigger:hover {
    filter: brightness(0.97);
  }

  .menu {
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .section {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 4px 2px;
  }
  .label {
    font-size: 10px;
    font-weight: var(--weight-heavy);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-heading);
  }
  .divider {
    height: 1px;
    background: var(--color-border);
    margin: 2px 0;
  }

  .seg {
    display: flex;
    gap: 4px;
    background: var(--color-surface-2);
    border-radius: var(--radius-md);
    padding: 3px;
  }
  .seg-btn {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 28px;
    padding: 0 8px;
    background: transparent;
    color: var(--color-text-dim);
    border: none;
    border-radius: 8px;
    cursor: pointer;
    font-size: var(--text-xs);
    font-weight: var(--weight-bold);
  }
  .seg-btn:hover {
    color: var(--color-text);
  }
  .seg-btn.active {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
  }
</style>
