<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import CommandMenu from '../CommandMenu.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/CommandMenu',
    component: CommandMenu,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      open: true,
      ariaLabel: 'Go to',
      placeholder: 'Search pages…',
      emptyText: 'No matching pages',
      onselect: () => undefined,
      onclose: () => undefined,
      entries: [
        { key: 'notebooks', label: 'Notebooks', group: 'Library', icon: 'titles' },
        { key: 'shelves', label: 'Shelves', group: 'Library', icon: 'storage' },
        { key: 'readers', label: 'Readers', group: 'People', icon: 'users' },
      ],
    },
  });
</script>

<Story name="Default" />
<Story name="Nothing to show" args={{ entries: [] }} />
