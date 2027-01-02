<script lang="ts">
  import type { FieldControl } from '../types';

  interface Props extends Partial<FieldControl> {
    checked: boolean;
    onchange: () => void;
    ariaLabel?: string;
  }
  let { checked, onchange, disabled = false, ariaLabel, ...control }: Props = $props();
</script>

<button
  {...control}
  type="button"
  class="toggle-switch"
  class:on={checked}
  {disabled}
  onclick={onchange}
  aria-label={ariaLabel}
  role="switch"
  aria-checked={checked}><span class="toggle-thumb"></span></button
>

<style>
  .toggle-switch {
    position: relative;
    display: inline-block;
    width: 36px;
    height: 20px;
    background: var(--color-surface-2);
    border: 1px solid var(--color-border);
    border-radius: 999px;
    cursor: pointer;
    padding: 0;
    transition: background 0.15s;
  }
  .toggle-switch::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    width: max(100%, var(--tap-min));
    height: max(100%, var(--tap-min));
    transform: translate(-50%, -50%);
  }
  .toggle-switch:hover:not(:disabled) {
    border-color: var(--color-text-dim);
  }
  .toggle-switch:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .toggle-switch:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .toggle-switch.on {
    background: var(--color-accent);
    border-color: var(--color-accent);
  }
  .toggle-thumb {
    position: absolute;
    top: 1px;
    left: 1px;
    width: 16px;
    height: 16px;
    background: var(--color-text-dim);
    border-radius: 50%;
    transition: transform 0.15s;
  }
  .toggle-switch.on .toggle-thumb {
    background: var(--color-on-accent);
    transform: translateX(16px);
  }
</style>
