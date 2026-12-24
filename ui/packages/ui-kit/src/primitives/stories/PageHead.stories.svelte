<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import PageHead from '../PageHead.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/PageHead',
    component: PageHead,
    tags: ['autodocs'],
  });
</script>

<Story name="With attention link">
  {#snippet template()}
    <PageHead health="warn" headlineHref="#attention">
      {#snippet title()}Storage{/snippet}
      {#snippet headline()}2 need attention{/snippet}
    </PageHead>
  {/snippet}
</Story>
