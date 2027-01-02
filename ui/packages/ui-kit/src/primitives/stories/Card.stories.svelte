<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Card from '../Card.svelte';
  import Button from '../Button.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Card',
    component: Card,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { title: 'Summary' },
  });
</script>

<Story name="Default">
  {#snippet template({ children: _children, actions: _actions, ...args })}
    <Card {...args}>Three items are ready.</Card>
  {/snippet}
</Story>

<Story name="With actions">
  {#snippet template({ children: _children, actions: _actions, ...args })}
    <Card {...args}>
      {#snippet actions()}<Button>Edit</Button>{/snippet}
      Three items are ready.
    </Card>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    title:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
>
  {#snippet template({ children: _children, actions: _actions, ...args })}
    <Card {...args}>
      {#snippet actions()}<Button>Edit</Button>{/snippet}
      A deliberately long piece of text that keeps going well past the width of a narrow screen so that
      wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container
    </Card>
  {/snippet}
</Story>
