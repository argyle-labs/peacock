<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import ActionMenu from '../ActionMenu.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/ActionMenu',
    component: ActionMenu,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      label: 'Actions',
      actions: [
        { key: 'lend', label: 'Lend' },
        { key: 'repair', label: 'Repair the cover' },
      ],
      onselect: () => undefined,
    },
  });
</script>

<Story name="Default" />
