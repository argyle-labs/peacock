<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ListField from '../ListField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/ListField',
    component: ListField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Ingredients' },
  });
</script>

<Story name="Default" />
<Story
  name="Filled"
  args={{ value: ['Flour', 'Water', 'Salt'], description: 'Shown to everyone in the group.' }}
/>
<Story name="Required" args={{ required: true }} />
<Story
  name="Error"
  args={{ value: ['Flour', 'Water', 'Salt'], required: true, error: 'This value is not accepted.' }}
/>
<Story name="Disabled" args={{ value: ['Flour', 'Water', 'Salt'], disabled: true }} />
<Story
  name="Long content"
  args={{
    value: ['Flour', 'Water', 'Salt'],
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
<Story name="Row error" args={{ value: ['Flour', ''], rowErrors: [undefined, 'Enter a name.'] }} />
