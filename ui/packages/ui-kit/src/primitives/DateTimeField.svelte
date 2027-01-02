<script lang="ts">
  import type { FieldProps } from '../types';
  import { localInputToUtc, utcToLocalInput } from '../utils/dateTime';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    /** RFC 3339 in UTC; shown and edited in the viewer's own time zone. */
    value?: string | null;
  }
  let { value = $bindable(null), required = false, ...field }: Props = $props();
</script>

<Field {...field} {required}>
  {#snippet children(control)}
    <input
      {...control}
      type="datetime-local"
      class="field-control"
      {required}
      step="any"
      max="9999-12-31T23:59"
      bind:value={() => utcToLocalInput(value), input => (value = localInputToUtc(input))}
    />
  {/snippet}
</Field>
