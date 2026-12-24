<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import LinkBar from '../LinkBar.svelte';

  const items = [
    { label: 'Overview', href: '#overview', current: true },
    { label: 'Disks', href: '#disks', current: false },
  ];
  const { Story } = defineMeta({
    title: 'Primitives/LinkBar',
    component: LinkBar,
    tags: ['autodocs'],
    args: { items, label: 'Storage' },
  });
</script>

<Story name="Tabs" />
<Story name="Chips" args={{ variant: 'chips' }} />
