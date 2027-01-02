<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ItemsField from '../ItemsField.svelte';
  import TextField from '../TextField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/ItemsField',
    component: ItemsField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
  const loans = [{ to: 'Ada' }, { to: 'Grace' }];
</script>

<Story name="Default">
  {#snippet template()}
    <ItemsField label="Loans" value={loans} blank={() => ({ to: '' })}>
      {#snippet children(i: number)}<TextField label="To" value={loans[i]?.to ?? ''} />{/snippet}
    </ItemsField>
  {/snippet}
</Story>

<Story name="Empty">
  {#snippet template()}
    <ItemsField label="Loans" value={[]} blank={() => ({ to: '' })} description="Who has it now.">
      <TextField label="To" />
    </ItemsField>
  {/snippet}
</Story>
