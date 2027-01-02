<script lang="ts">
  import Button from '../Button.svelte';
  import Form from '../Form.svelte';
  import ObjectField from '../ObjectField.svelte';
  import TextField from '../TextField.svelte';

  interface Props {
    onsubmit: () => void | Promise<void>;
    busy?: boolean;
    error?: string;
    disabled?: boolean;
  }
  let { disabled = false, ...form }: Props = $props();

  let value = $state({ town: 'Exampleton' });
</script>

<Form {...form} ariaLabel="Harness form">
  <ObjectField label="Address" {value} {disabled}>
    {#snippet children(fields: { town: string })}<TextField
        label="Town"
        bind:value={fields.town}
      />{/snippet}
  </ObjectField>
  {#snippet footer(working)}
    <Button type="submit" disabled={working}>Save {value.town}</Button>
  {/snippet}
</Form>
