<script lang="ts">
  import type { FieldProps } from '../types';
  import Field from './Field.svelte';
  import ToggleSwitch from './ToggleSwitch.svelte';

  interface Props extends FieldProps {
    value?: boolean;
  }
  let { value = $bindable(false), ...field }: Props = $props();
</script>

<Field {...field}>
  {#snippet children(control)}
    <div>
      <ToggleSwitch {...control} checked={value} onchange={() => (value = !value)} />
    </div>
  {/snippet}
</Field>
