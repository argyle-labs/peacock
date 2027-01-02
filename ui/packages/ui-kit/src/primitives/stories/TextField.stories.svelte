<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import TextField from '../TextField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/TextField',
    component: TextField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Display name' },
  });
</script>

<Story name="Default" />
<Story
  name="Filled"
  args={{ value: 'Blue notebook', description: 'Shown to everyone in the group.' }}
/>
<Story name="Required" args={{ required: true }} />
<Story
  name="Error"
  args={{ value: 'Blue notebook', required: true, error: 'This value is not accepted.' }}
/>
<Story name="Disabled" args={{ value: 'Blue notebook', disabled: true }} />
<Story
  name="Long content"
  args={{
    value: 'Blue notebook',
    label:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
<Story
  name="Multiline"
  args={{ label: 'Notes', multiline: true, value: 'First line\nSecond line' }}
/>
