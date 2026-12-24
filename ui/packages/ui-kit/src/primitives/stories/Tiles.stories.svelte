<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Tiles from '../Tiles.svelte';

  const tiles = [
    { id: 'capacity', label: 'Capacity', href: null, health: 'ok' as const, value: '81 of 140 TB' },
    {
      id: 'disks',
      label: 'Disks',
      href: '#disks',
      health: 'warn' as const,
      value: '14 · 1 warning',
    },
  ];
  const { Story } = defineMeta({ title: 'Primitives/Tiles', component: Tiles, tags: ['autodocs'] });
</script>

<Story name="Default">
  {#snippet template()}
    <Tiles {tiles}>
      {#snippet value(tile: (typeof tiles)[number])}{tile.value}{/snippet}
    </Tiles>
  {/snippet}
</Story>
