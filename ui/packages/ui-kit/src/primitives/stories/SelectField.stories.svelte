<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import SelectField from '../SelectField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/SelectField',
    component: SelectField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      label: 'Size',
      options: [
        { value: 'small', label: 'Small' },
        { value: 'medium', label: 'Medium' },
        { value: 'large', label: 'Large' },
      ],
    },
  });
</script>

<Story name="Default" />
<Story name="Filled" args={{ value: 'medium', description: 'Shown to everyone in the group.' }} />
<Story name="Required" args={{ required: true }} />
<Story
  name="Error"
  args={{ value: 'medium', required: true, error: 'This value is not accepted.' }}
/>
<Story name="Disabled" args={{ value: 'medium', disabled: true }} />
<Story
  name="Long content"
  args={{
    value: 'medium',
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
<Story
  name="Long option"
  args={{
    value: 'long',
    options: [
      {
        value: 'long',
        label:
          'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
      },
    ],
  }}
/>
