<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import NumberField from '../NumberField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/NumberField',
    component: NumberField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Quantity', min: 0, max: 100, step: 1 },
  });
</script>

<Story name="Default" />
<Story name="Filled" args={{ value: 12, description: 'Shown to everyone in the group.' }} />
<Story name="Required" args={{ required: true }} />
<Story name="Error" args={{ value: 12, required: true, error: 'This value is not accepted.' }} />
<Story name="Disabled" args={{ value: 12, disabled: true }} />
<Story
  name="Long content"
  args={{
    value: 12,
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
