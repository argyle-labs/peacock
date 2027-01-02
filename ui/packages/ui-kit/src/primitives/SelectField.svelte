<script lang="ts">
  import type { FieldProps, Option } from '../types';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string | null;
    options: Option<string>[];
    emptyLabel?: string;
  }
  let {
    value = $bindable(null),
    options,
    emptyLabel = 'None',
    required = false,
    ...field
  }: Props = $props();
</script>

<Field {...field} {required}>
  {#snippet children(control)}
    <select
      {...control}
      class="field-control"
      {required}
      bind:value={() => value ?? '', next => (value = next === '' ? null : next)}
    >
      {#if !required}
        <option value="">{emptyLabel}</option>
      {:else if value === null}
        <option value="" disabled hidden>Choose an option</option>
      {/if}
      {#each options as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  {/snippet}
</Field>
