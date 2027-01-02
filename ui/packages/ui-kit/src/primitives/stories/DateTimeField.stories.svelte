<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import DateTimeField from '../DateTimeField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/DateTimeField',
    component: DateTimeField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Starts at' },
  });
</script>

<Story name="Default" />
<Story
  name="Filled"
  args={{ value: '2030-06-15T12:30:00Z', description: 'Shown to everyone in the group.' }}
/>
<Story name="Required" args={{ required: true }} />
<Story
  name="Error"
  args={{ value: '2030-06-15T12:30:00Z', required: true, error: 'This value is not accepted.' }}
/>
<Story name="Disabled" args={{ value: '2030-06-15T12:30:00Z', disabled: true }} />
<Story
  name="Long content"
  args={{
    value: '2030-06-15T12:30:00Z',
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
