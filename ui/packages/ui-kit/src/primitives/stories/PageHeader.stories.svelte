<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import PageHeader from '../PageHeader.svelte';
  import SearchField from '../SearchField.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/PageHeader',
    component: PageHeader,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
</script>

<Story name="Default" args={{ title: 'Notebooks' }} />
<Story
  name="Description"
  args={{ title: 'Notebooks', description: 'Every notebook on the shelf, newest first.' }}
/>
<Story name="Trailing">
  {#snippet template()}
    <PageHeader title="Notebooks" description="Every notebook on the shelf.">
      {#snippet trailing()}<SearchField label="Search notebooks" placeholder="Search" />{/snippet}
    </PageHeader>
  {/snippet}
</Story>
