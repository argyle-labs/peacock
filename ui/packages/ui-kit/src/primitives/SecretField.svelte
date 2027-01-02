<script lang="ts">
  import type { FieldControl, FieldProps } from '../types';
  import Button from './Button.svelte';
  import Field from './Field.svelte';

  interface Props extends FieldProps {
    value?: string;
  }
  let { value = $bindable(''), label, required = false, ...field }: Props = $props();

  let revealed = $state(false);
  const action = $derived(revealed ? 'Hide' : 'Show');
</script>

<Field {...field} {label} {required}>
  {#snippet children(control: FieldControl)}
    <div class="field-row">
      <input
        {...control}
        type={revealed ? 'text' : 'password'}
        class="field-control"
        {required}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        bind:value
      />
      <Button
        disabled={control.disabled}
        ariaLabel={`${action} ${label}`}
        onclick={() => (revealed = !revealed)}>{action}</Button
      >
    </div>
  {/snippet}
</Field>
