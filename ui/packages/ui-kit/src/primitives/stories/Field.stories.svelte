<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Field from '../Field.svelte';
  import type { FieldControl } from '../../types';

  const { Story } = defineMeta({
    title: 'Primitives/Field',
    component: Field,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Colour', description: 'Any colour name.' },
  });
</script>

{#snippet custom(control: FieldControl)}
  <input {...control} type="text" class="field-control" value="Green" />
{/snippet}

<Story name="Default">
  {#snippet template({ children: _children, ...args })}
    <Field {...args} children={custom} />
  {/snippet}
</Story>

<Story name="Error" args={{ required: true, error: 'This colour is not available.' }}>
  {#snippet template({ children: _children, ...args })}
    <Field {...args} children={custom} />
  {/snippet}
</Story>

<Story name="Disabled" args={{ disabled: true }}>
  {#snippet template({ children: _children, ...args })}
    <Field {...args} children={custom} />
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
>
  {#snippet template({ children: _children, ...args })}
    <Field {...args} children={custom} />
  {/snippet}
</Story>
