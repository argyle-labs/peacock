<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import LiveStatus from '../LiveStatus.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/LiveStatus',
    component: LiveStatus,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: { onshow: () => undefined },
  });
</script>

<Story name="Not live" args={{ offline: true }} />
<Story name="Updated" args={{ updated: true }} />
<Story name="Both" args={{ offline: true, updated: true }} />
