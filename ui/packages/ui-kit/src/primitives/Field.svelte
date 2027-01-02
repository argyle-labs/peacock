<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { FieldControl, FieldProps } from '../types';

  interface Props extends FieldProps {
    hideLabel?: boolean;
    /** Renders a fieldset and legend, for a field made of several controls. */
    group?: boolean;
    children: Snippet<[FieldControl]>;
  }
  let {
    label,
    required = false,
    description,
    error,
    disabled = false,
    hideLabel = false,
    group = false,
    children,
  }: Props = $props();

  const id = $props.id();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy = $derived(
    [description && descriptionId, error && errorId].filter(Boolean).join(' ') || undefined,
  );
  const control = $derived<FieldControl>({
    id,
    disabled,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
    'aria-required': required ? true : undefined,
  });
</script>

{#snippet name()}
  {label}{#if required}<span class="field-required" aria-hidden="true">*</span>{/if}
{/snippet}

{#snippet body()}
  {#if description}<p class="field-description" id={descriptionId}>{description}</p>{/if}
  {@render children(control)}
  {#if error}<p class="field-error" id={errorId}>{error}</p>{/if}
{/snippet}

{#if group}
  <fieldset class="field" {disabled} aria-describedby={describedBy}>
    <legend class="field-label" class:visually-hidden={hideLabel}>
      {@render name()}{#if required}<span class="visually-hidden">required</span>{/if}
    </legend>
    {@render body()}
  </fieldset>
{:else}
  <div class="field">
    <label class="field-label" class:visually-hidden={hideLabel} for={id}>{@render name()}</label>
    {@render body()}
  </div>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }
  .field-label {
    padding: 0;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text);
    overflow-wrap: anywhere;
  }
  legend {
    margin-bottom: var(--space-1);
  }
  .field-required {
    margin-left: var(--space-1);
    color: var(--color-error);
  }
  .field-description,
  .field-error {
    margin: 0;
    font-size: var(--text-xs);
    overflow-wrap: anywhere;
  }
  .field-description {
    color: var(--color-text-dim);
  }
  .field-error {
    color: var(--color-error);
  }
  .field :global(.field-control) {
    width: 100%;
    min-width: 0;
    min-height: max(var(--space-8), var(--tap-min));
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-text-dim);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
    font-family: inherit;
    font-size: var(--text-base);
  }
  .field :global(.field-control[aria-invalid]) {
    border-color: var(--color-error);
  }
  .field :global(.field-control:disabled) {
    opacity: var(--opacity-disabled);
  }
  .field :global(textarea.field-control) {
    min-height: calc(var(--space-8) * 3);
    resize: vertical;
  }
  .field :global(.field-row) {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }
</style>
