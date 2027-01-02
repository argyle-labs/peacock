<script lang="ts">
  import type { FieldProps } from '../types';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string;
    minLength?: number | undefined;
    maxLength?: number | undefined;
    pattern?: string | undefined;
    multiline?: boolean | undefined;
  }
  let {
    value = $bindable(''),
    minLength,
    maxLength,
    pattern,
    multiline = false,
    required = false,
    ...field
  }: Props = $props();
</script>

<Field {...field} {required}>
  {#snippet children(control)}
    {#if multiline}
      <textarea
        {...control}
        class="field-control"
        {required}
        minlength={minLength}
        maxlength={maxLength}
        bind:value></textarea>
    {:else}
      <input
        {...control}
        type="text"
        class="field-control"
        {required}
        minlength={minLength}
        maxlength={maxLength}
        {pattern}
        bind:value
      />
    {/if}
  {/snippet}
</Field>
