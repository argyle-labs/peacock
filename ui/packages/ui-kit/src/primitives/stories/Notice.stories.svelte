<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Notice from '../Notice.svelte';
  import Button from '../Button.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Notice',
    component: Notice,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { title: 'Storage is almost full', description: 'Remove items you no longer need.' },
  });
</script>

<Story name="Neutral" args={{ tone: 'neutral' }} />
<Story name="Success" args={{ tone: 'success' }} />
<Story name="Warning" args={{ tone: 'warning' }} />
<Story name="Error" args={{ tone: 'error' }} />
<Story name="Info" args={{ tone: 'info' }} />
<Story name="Accent" args={{ tone: 'accent' }} />

<Story name="With actions" args={{ tone: 'warning' }}>
  {#snippet template({ actions: _actions, ...args })}
    <Notice {...args}>
      {#snippet actions()}
        <Button>Review items</Button>
        <Button>Dismiss</Button>
      {/snippet}
    </Notice>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    tone: 'error',
    title:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
    description:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
/>
