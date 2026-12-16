<script lang="ts">
  import { Tooltip } from '@peacock/ui-kit';
  import {
    MODE_PREFERENCES,
    getModePreference,
    nextModePreference,
    setModePreference,
  } from '$lib/stores/theme.svelte';

  const preference = $derived(getModePreference());
  const label = $derived(MODE_PREFERENCES.find(m => m.id === preference)?.label ?? 'System');
  let announcement = $state('');

  function cycle() {
    setModePreference(nextModePreference(preference));
    announcement = `Theme: ${label}`;
  }
</script>

<Tooltip text="Theme: {label}">
  <button
    type="button"
    class="toggle"
    data-state={preference}
    onclick={cycle}
    aria-label="Theme: {label}"
  >
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <mask id="theme-toggle-crescent">
        <rect width="24" height="24" fill="white" />
        <circle class="bite" cx="24" cy="2" r="6" fill="black" />
      </mask>
      <g class="celestial">
        <circle
          class="disc"
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          mask="url(#theme-toggle-crescent)"
        />
        <g class="rays" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path
            d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M4.6 19.4 6 18M18 6l1.4-1.4"
          />
        </g>
      </g>
      <g class="monitor" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" stroke-linecap="round" />
      </g>
    </svg>
  </button>
</Tooltip>
<span class="announce" role="status" aria-live="polite">{announcement}</span>

<style>
  .toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    background: transparent;
    color: var(--color-text-dim);
    border: 0;
    border-radius: var(--radius-md);
    cursor: pointer;
  }
  .toggle:hover {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }
  .toggle:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .announce {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  svg * {
    transform-box: fill-box;
    transform-origin: center;
    transition:
      transform 300ms cubic-bezier(0.4, 0, 0.2, 1),
      opacity 300ms ease;
  }
  .celestial {
    transform-box: view-box;
  }
  .bite {
    transform-origin: 0 0;
  }

  [data-state='system'] .celestial {
    opacity: 0;
    transform: scale(0.5) rotate(-90deg);
  }
  [data-state='system'] .monitor {
    opacity: 1;
    transform: scale(1);
  }

  .monitor {
    opacity: 0;
    transform: scale(0.6);
  }

  [data-state='dark'] .disc {
    transform: scale(1.7);
  }
  [data-state='dark'] .bite {
    transform: translate(-7.5px, 6px);
  }
  [data-state='dark'] .rays {
    opacity: 0;
    transform: scale(0.4) rotate(45deg);
  }
  [data-state='dark'] .celestial {
    transform: rotate(-30deg);
  }

  @media (prefers-reduced-motion: reduce) {
    svg * {
      transition: none;
    }
  }
</style>
