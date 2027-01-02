<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import Button from '../Button.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/ConfirmDialog',
    component: ConfirmDialog,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      open: true,
      title: 'Archive this item?',
      confirmLabel: 'Archive',
      onconfirm: () => undefined,
      oncancel: () => undefined,
    },
  });
</script>

<script lang="ts">
  let open = $state(false);
</script>

<Story name="Default">
  {#snippet template({ children: _children, ...args })}
    <ConfirmDialog {...args}>
      <p>This cannot be undone.</p>
    </ConfirmDialog>
  {/snippet}
</Story>

<Story name="Danger" args={{ danger: true, title: 'Delete this item?', confirmLabel: 'Delete' }}>
  {#snippet template({ children: _children, ...args })}
    <ConfirmDialog {...args}>
      <p>This cannot be undone.</p>
    </ConfirmDialog>
  {/snippet}
</Story>

<Story name="Busy" args={{ busy: true }}>
  {#snippet template({ children: _children, ...args })}
    <ConfirmDialog {...args}>
      <p>This cannot be undone.</p>
    </ConfirmDialog>
  {/snippet}
</Story>

<Story name="Error" args={{ error: 'The item could not be archived.' }}>
  {#snippet template({ children: _children, ...args })}
    <ConfirmDialog {...args}>
      <p>This cannot be undone.</p>
    </ConfirmDialog>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    title:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
>
  {#snippet template({ children: _children, ...args })}
    <ConfirmDialog {...args}>
      <p>
        A deliberately long piece of text that keeps going well past the width of a narrow screen so
        that wrapping can be checked, including an
        unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container
      </p>
    </ConfirmDialog>
  {/snippet}
</Story>

<Story name="Interactive">
  {#snippet template()}
    <Button onclick={() => (open = true)}>Archive</Button>
    <ConfirmDialog
      {open}
      title="Archive this item?"
      confirmLabel="Archive"
      onconfirm={() => {
        open = false;
      }}
      oncancel={() => (open = false)}
    >
      <p>You can restore it later.</p>
    </ConfirmDialog>
  {/snippet}
</Story>
