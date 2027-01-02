<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import KeyValueList from '../KeyValueList.svelte';
  import Button from '../Button.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/KeyValueList',
    component: KeyValueList,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
</script>

<Story
  name="Default"
  args={{
    items: [
      { label: 'Name', value: 'Blue notebook' },
      { label: 'Size', value: 'Medium' },
      { label: 'Notes', value: null },
    ],
  }}
/>

<Story
  name="Hidden label"
  args={{ items: [{ label: 'Notes', hideLabel: true, value: 'The heading above says Notes' }] }}
/>

<Story name="Snippet value">
  {#snippet template()}
    {#snippet owner()}<Button size="sm">Choose an owner</Button>{/snippet}
    <KeyValueList
      items={[
        { label: 'Name', value: 'Blue notebook' },
        { label: 'Owner', value: owner },
      ]}
    />
  {/snippet}
</Story>

<Story name="Shared value snippet">
  {#snippet template()}
    <KeyValueList
      items={[
        { key: 'name', label: 'Name', text: 'Blue notebook' },
        { key: 'alias', label: 'Name', text: 'Same label, its own key' },
      ]}
    >
      {#snippet value(item: { text: string })}<strong>{item.text}</strong>{/snippet}
    </KeyValueList>
  {/snippet}
</Story>

<Story
  name="Long content"
  args={{
    items: [
      {
        label:
          'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
        value:
          'A deliberately long piece of text that keeps going well past the width of a narrow screen so that wrapping can be checked, including an unbroken_token_that_has_no_spaces_and_must_still_wrap_inside_its_container',
      },
    ],
  }}
/>
