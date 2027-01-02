<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Bytes from '../Bytes.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Bytes',
    component: Bytes,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
</script>

<Story name="Default" args={{ value: 1_500_000 }} />
<Story name="Zero" args={{ value: 0 }} />
<Story name="Large" args={{ value: 18_000_000_000_000 }} />
