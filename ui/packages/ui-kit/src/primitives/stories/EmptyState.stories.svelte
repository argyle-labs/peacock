<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import EmptyState from '../EmptyState.svelte';
  import Button from '../Button.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/EmptyState',
    component: EmptyState,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { title: 'No items yet' },
  });
</script>

<Story name="Default" />
<Story name="With description" args={{ description: 'Items you add will appear here.' }} />

<Story name="With action" args={{ description: 'Items you add will appear here.' }}>
  {#snippet template({ action: _action, ...args })}
    <EmptyState {...args}>
      {#snippet action()}<Button variant="primary">Add an item</Button>{/snippet}
    </EmptyState>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    title:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
