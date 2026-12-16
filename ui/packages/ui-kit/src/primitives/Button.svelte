<script lang="ts">
  interface Props {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'xs' | 'sm' | 'md';
    disabled?: boolean;
    type?: 'button' | 'submit';
    title?: string;
    ariaLabel?: string;
    ariaHaspopup?: 'dialog' | 'menu' | 'listbox';
    ariaExpanded?: boolean;
    onclick?: () => void;
    children: import('svelte').Snippet;
  }
  let {
    variant = 'secondary',
    size = 'md',
    disabled = false,
    type = 'button',
    title,
    ariaLabel,
    ariaHaspopup,
    ariaExpanded,
    onclick,
    children,
  }: Props = $props();
</script>

<button
  {type}
  {disabled}
  {title}
  aria-label={ariaLabel}
  aria-haspopup={ariaHaspopup}
  aria-expanded={ariaExpanded}
  class="btn btn--{variant} btn--{size}"
  {onclick}
>
  {@render children()}
</button>

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    border: 0;
    border-radius: 11px;
    cursor: pointer;
    font-family: inherit;
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    transition:
      background var(--transition-fast),
      filter var(--transition-fast),
      box-shadow var(--transition-fast);
    white-space: nowrap;
  }
  .btn:disabled {
    opacity: var(--opacity-disabled);
    cursor: not-allowed;
  }
  .btn:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .btn--md {
    padding: 9px 16px;
    font-size: 0.875rem;
  }
  .btn--sm {
    padding: 6px 12px;
    font-size: var(--text-sm);
    border-radius: var(--radius-md);
  }
  .btn--xs {
    padding: 3px 10px;
    font-size: var(--text-xs);
    border-radius: 8px;
  }

  .btn--primary {
    background: var(--gradient-primary);
    color: var(--color-on-accent);
    box-shadow: var(--shadow-primary);
  }
  .btn--primary:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .btn--secondary {
    background: var(--color-accent-soft);
    color: var(--color-accent-dim);
  }
  .btn--secondary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-accent-soft) 80%, var(--color-accent) 20%);
  }

  .btn--ghost {
    background: transparent;
    color: var(--color-text-dim);
  }
  .btn--ghost:hover:not(:disabled) {
    background: var(--color-accent-soft);
    color: var(--color-text);
  }

  .btn--danger {
    background: var(--color-danger-soft);
    color: var(--color-danger-text);
  }
  .btn--danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-danger-soft) 70%, var(--color-error) 30%);
  }
</style>
