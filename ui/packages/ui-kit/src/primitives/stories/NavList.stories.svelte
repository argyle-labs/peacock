<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import NavList from '../NavList.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/NavList',
    component: NavList,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      ariaLabel: 'Main',
      current: '#shelves',
      groups: [
        {
          key: 'library',
          title: 'Library',
          items: [
            { key: 'notebooks', label: 'Notebooks', href: '#notebooks', icon: 'titles' },
            { key: 'shelves', label: 'Shelves', href: '#shelves', icon: 'storage' },
          ],
        },
        {
          key: 'people',
          title: 'People',
          items: [{ key: 'readers', label: 'Readers', href: '#readers', icon: 'no such icon' }],
        },
      ],
    },
  });
</script>

<Story name="Default" />
