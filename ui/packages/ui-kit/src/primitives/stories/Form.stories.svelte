<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Form from '../Form.svelte';
  import Button from '../Button.svelte';
  import NumberField from '../NumberField.svelte';
  import TextField from '../TextField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Form',
    component: Form,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { ariaLabel: 'Item details', onsubmit: () => undefined },
  });
</script>

<Story name="Default">
  {#snippet template({ children: _children, footer: _footer, ...args })}
    <Form {...args}>
      <TextField label="Name" value="Blue notebook" required />
      <NumberField label="Quantity" value={3} />
      {#snippet footer(busy)}
        <Button disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
      {/snippet}
    </Form>
  {/snippet}
</Story>

<Story name="Busy" args={{ busy: true }}>
  {#snippet template({ children: _children, footer: _footer, ...args })}
    <Form {...args}>
      <TextField label="Name" value="Blue notebook" required />
      <NumberField label="Quantity" value={3} />
      {#snippet footer(busy)}
        <Button disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
      {/snippet}
    </Form>
  {/snippet}
</Story>

<Story name="Error" args={{ error: 'The item could not be saved.' }}>
  {#snippet template({ children: _children, footer: _footer, ...args })}
    <Form {...args}>
      <TextField label="Name" value="Blue notebook" required />
      <NumberField label="Quantity" value={3} />
      {#snippet footer(busy)}
        <Button disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
      {/snippet}
    </Form>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    error:
      'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
  }}
>
  {#snippet template({ children: _children, footer: _footer, ...args })}
    <Form {...args}>
      <TextField label="Name" value="Blue notebook" required />
      <NumberField label="Quantity" value={3} />
      {#snippet footer(busy)}
        <Button disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
      {/snippet}
    </Form>
  {/snippet}
</Story>
