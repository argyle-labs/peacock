<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import TabBar from '../TabBar.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/TabBar',
    component: TabBar,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
</script>

<script lang="ts">
  const few = [
    { value: 'overview', label: 'Overview' },
    { value: 'history', label: 'History' },
    { value: 'settings', label: 'Settings' },
  ];
  const many = [
    ...few,
    ...Array.from({ length: 12 }, (_, i) => ({
      value: `extra-${i}`,
      label: `Additional section ${i + 1}`,
    })),
  ];

  let tab = $state('overview');
</script>

<Story name="Default">
  {#snippet template()}
    <TabBar ariaLabel="Sections" items={few} value={tab} onchange={(v: string) => (tab = v)}>
      {#snippet children(value)}Content of the {value} section.{/snippet}
    </TabBar>
  {/snippet}
</Story>

<Story name="Long content">
  {#snippet template()}
    <TabBar ariaLabel="Sections" items={many} value={tab} onchange={(v: string) => (tab = v)}>
      {#snippet children(value)}Content of the {value} section.{/snippet}
    </TabBar>
  {/snippet}
</Story>
