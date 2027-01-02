<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import SearchField from '../SearchField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/SearchField',
    component: SearchField,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { label: 'Search items', placeholder: 'Search items' },
  });
</script>

<Story name="Default" />
<Story name="Filled" args={{ value: 'notebook' }} />
<Story name="Disabled" args={{ value: 'notebook', disabled: true }} />
<Story
  name="Long content"
  args={{
    value:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
