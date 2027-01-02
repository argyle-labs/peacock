<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ObjectField from '../ObjectField.svelte';
  import TextField from '../TextField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/ObjectField',
    component: ObjectField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Delivery address' },
  });
</script>

<script lang="ts">
  let address = $state({ street: 'Sample Street 1', town: 'Exampleton' });
</script>

<Story name="Default">
  {#snippet template({ children: _children, value: _value, ...args })}
    <ObjectField {...args} value={address}>
      {#snippet children(fields: { street: string; town: string })}
        <TextField label="Street" bind:value={fields.street} />
        <TextField label="Town" bind:value={fields.town} />
      {/snippet}
    </ObjectField>
  {/snippet}
</Story>

<Story name="Error" args={{ required: true, error: 'The address is incomplete.' }}>
  {#snippet template({ children: _children, value: _value, ...args })}
    <ObjectField {...args} value={address}>
      {#snippet children(fields: { street: string; town: string })}
        <TextField label="Street" bind:value={fields.street} />
        <TextField label="Town" bind:value={fields.town} />
      {/snippet}
    </ObjectField>
  {/snippet}
</Story>

<Story name="Disabled" args={{ disabled: true }}>
  {#snippet template({ children: _children, value: _value, ...args })}
    <ObjectField {...args} value={address}>
      {#snippet children(fields: { street: string; town: string })}
        <TextField label="Street" bind:value={fields.street} />
        <TextField label="Town" bind:value={fields.town} />
      {/snippet}
    </ObjectField>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
>
  {#snippet template({ children: _children, value: _value, ...args })}
    <ObjectField {...args} value={address}>
      {#snippet children(fields: { street: string; town: string })}
        <TextField label="Street" bind:value={fields.street} />
        <TextField label="Town" bind:value={fields.town} />
      {/snippet}
    </ObjectField>
  {/snippet}
</Story>
