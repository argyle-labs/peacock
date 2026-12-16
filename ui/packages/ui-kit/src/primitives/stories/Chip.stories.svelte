<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Chip from '../Chip.svelte';
  import CountBadge from '../CountBadge.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Chip',
    component: Chip,
    tags: ['autodocs'],
  });
</script>

<Story name="Filter chips">
  {#snippet template()}
    <div style="display:flex; gap:0.5rem;">
      <Chip selected onclick={() => undefined}>All</Chip>
      <Chip onclick={() => undefined}>Movies</Chip>
      <Chip onclick={() => undefined}>Shows</Chip>
      <Chip>Static</Chip>
    </div>
  {/snippet}
</Story>

<Story name="Count badges">
  {#snippet template()}
    <div style="display:flex; gap:0.5rem; align-items:center;">
      <CountBadge count={3} />
      <CountBadge count={12} tone="accent" label="requests" />
    </div>
  {/snippet}
</Story>

<Story name="Media look">
  {#snippet template()}
    <div
      data-look="media"
      style="padding:1rem; background:var(--gradient-page); display:flex; gap:0.5rem;"
    >
      <Chip selected onclick={() => undefined}>All</Chip>
      <Chip onclick={() => undefined}>Movies</Chip>
    </div>
  {/snippet}
</Story>
