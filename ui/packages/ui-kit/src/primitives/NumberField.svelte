<script lang="ts">
  import type { FieldProps } from '../types';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: number | null;
    min?: number | undefined;
    max?: number | undefined;
    step?: number | undefined;
  }
  let { value = $bindable(null), min, max, step, required = false, ...field }: Props = $props();
</script>

<Field {...field} {required}>
  {#snippet children(control)}
    <input
      {...control}
      type="number"
      class="field-control"
      {required}
      {min}
      {max}
      step={step ?? 'any'}
      bind:value
    />
  {/snippet}
</Field>
