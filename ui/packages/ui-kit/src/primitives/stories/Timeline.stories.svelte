<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Timeline from '../Timeline.svelte';

  const items = [
    {
      id: '1',
      when: '3h ago',
      label: 'failover',
      tone: 'warning' as const,
      title: 'Failed over',
      body: 'The first source stopped answering',
    },
  ];
  const { Story } = defineMeta({
    title: 'Primitives/Timeline',
    component: Timeline,
    tags: ['autodocs'],
  });
</script>

<Story name="Default">
  {#snippet template()}
    <Timeline {items}>
      {#snippet title(item: (typeof items)[number])}{item.title}{/snippet}
      {#snippet body(item: (typeof items)[number])}{item.body}{/snippet}
    </Timeline>
  {/snippet}
</Story>
