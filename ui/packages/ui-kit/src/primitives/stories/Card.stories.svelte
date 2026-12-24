<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Card from '../Card.svelte';
  import Badge from '../Badge.svelte';

  const { Story } = defineMeta({ title: 'Primitives/Card', component: Card, tags: ['autodocs'] });
</script>

<Story name="Titled with trailing">
  {#snippet template()}
    <Card title="Sources">
      {#snippet trailing()}<Badge tone="success">in sync</Badge>{/snippet}
      <p>Card body</p>
    </Card>
  {/snippet}
</Story>
