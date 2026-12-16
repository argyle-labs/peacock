<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Tooltip from '../Tooltip.svelte';
  import IconButton from '../IconButton.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Tooltip',
    component: Tooltip,
    tags: ['autodocs'],
  });
</script>

<Story name="Icon button">
  {#snippet template()}
    <Tooltip text="Theme: Dark">
      <IconButton title="">☾</IconButton>
    </Tooltip>
  {/snippet}
</Story>
