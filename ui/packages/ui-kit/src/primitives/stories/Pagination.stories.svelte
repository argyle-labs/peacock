<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Pagination from '../Pagination.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Pagination',
    component: Pagination,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
    args: {
      hasNext: true,
      hasPrevious: true,
      onnext: () => undefined,
      onprevious: () => undefined,
    },
  });
</script>

<Story name="Default" />
<Story name="First page" args={{ hasPrevious: false }} />
<Story name="Last page" args={{ hasNext: false }} />
<Story name="Single page" args={{ hasNext: false, hasPrevious: false }} />
