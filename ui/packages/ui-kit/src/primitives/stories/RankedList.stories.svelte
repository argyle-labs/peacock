<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import RankedList from '../RankedList.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/RankedList',
    component: RankedList,
    tags: ['autodocs'],
  });
</script>

<script lang="ts">
  interface Source {
    id: string;
    name: string;
  }

  let items = $state<Source[]>([
    { id: 'a', name: 'first source' },
    { id: 'b', name: 'second source' },
  ]);

  function nameOf(item: Source): string {
    return item.name;
  }

  function reorder(ids: string[]) {
    items = ids
      .map(id => items.find(item => item.id === id))
      .filter((item): item is Source => item !== undefined);
  }
</script>

<Story name="Default">
  {#snippet template()}
    <RankedList {items} label="Sources" {nameOf} onreorder={reorder}>
      {#snippet row(item: Source)}{item.name}{/snippet}
    </RankedList>
  {/snippet}
</Story>
