<script lang="ts">
  import { CheckIcon, ChevronDownIcon, MoonIcon, Popover, SunIcon } from '@peacock/ui-kit';
  import { shell } from '$lib/nav';
  import {
    ACCENTS,
    FONT_SIZES,
    MODE_PREFERENCES,
    getAccent,
    setAccent,
    getModePreference,
    setModePreference,
    getFontSize,
    setFontSize,
  } from '$lib/stores/theme.svelte';

  let open = $state(false);

  const text = $derived(shell().text());
  const accent = $derived(getAccent());
  const preference = $derived(getModePreference());
  const fontSize = $derived(getFontSize());
</script>

<Popover bind:open align="end" width={220}>
  {#snippet trigger()}
    <button
      class="trigger"
      onclick={() => (open = !open)}
      aria-label={text.themeSettings}
      title={text.themeSettings}
    >
      <span class="swatch" style="background: var(--color-accent)"></span>
      <ChevronDownIcon />
    </button>
  {/snippet}

  <div class="menu">
    <div class="section">
      <div class="label">{text.mode}</div>
      <div class="seg">
        {#each MODE_PREFERENCES as m (m)}
          <button
            class="seg-btn {preference === m ? 'active' : ''}"
            onclick={() => {
              setModePreference(m);
            }}
            aria-pressed={preference === m}
          >
            {#if m === 'dark'}<MoonIcon />{:else if m === 'light'}<SunIcon />{/if}
            {text.modes[m]}
          </button>
        {/each}
      </div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="label">{text.accent}</div>
      <div class="palette-list">
        {#each ACCENTS as a (a)}
          <button
            class="palette-item {accent === a ? 'active' : ''}"
            data-accent={a}
            onclick={() => {
              setAccent(a);
            }}
            aria-pressed={accent === a}
          >
            <span class="swatch-lg"></span>
            <span class="palette-label">{text.accents[a]}</span>
            {#if accent === a}
              <span class="check"><CheckIcon /></span>
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="label">{text.fontSize}</div>
      <div class="seg">
        {#each FONT_SIZES as f (f.id)}
          <button
            class="seg-btn {fontSize === f.id ? 'active' : ''}"
            onclick={() => {
              setFontSize(f.id);
            }}
            aria-pressed={fontSize === f.id}
            style="font-size: {f.px}px"
          >
            {text.fontSizes[f.id]}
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
    gap: 6px;
    min-height: max(32px, var(--tap-min));
    padding: 0 8px;
    background: var(--color-surface);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: 4px;
    cursor: pointer;
  }
  .trigger:hover {
    background: var(--color-surface-2);
  }
  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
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
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text-muted);
  }
  .divider {
    height: 1px;
    background: var(--color-border);
    margin: 2px 0;
  }

  .palette-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .palette-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: max(36px, var(--tap-min));
    padding: 0 8px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 4px;
    cursor: pointer;
    color: var(--color-text-muted);
    text-align: left;
    font-size: var(--text-xs);
  }
  .palette-item:hover {
    background: var(--color-surface-2);
    color: var(--color-text);
  }
  .palette-item.active {
    background: var(--color-surface-2);
    border-color: var(--color-accent);
    color: var(--color-text);
  }
  .swatch-lg {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--color-accent);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
    flex-shrink: 0;
  }
  .palette-label {
    flex: 1;
  }
  .check {
    color: var(--color-accent);
    flex-shrink: 0;
  }

  /* Segmented control */
  .seg {
    display: flex;
    gap: 4px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 4px;
    padding: 2px;
  }
  .seg-btn {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: max(30px, var(--tap-min));
    padding: 0 8px;
    background: transparent;
    color: var(--color-text-muted);
    border: none;
    border-radius: 3px;
    cursor: pointer;
    font-size: var(--text-xs);
  }
  .seg-btn:hover {
    background: var(--color-surface-2);
  }
  .seg-btn.active {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
</style>
