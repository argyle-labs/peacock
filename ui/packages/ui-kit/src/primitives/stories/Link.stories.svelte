<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Link from '../Link.svelte';

  const { Story } = defineMeta({
    title: 'Primitives/Link',
    component: Link,
    tags: ['autodocs'],
    parameters: { a11y: { test: 'error' } },
  });
</script>

<Story name="Default">
  {#snippet template()}<Link href="#notebook">Blue notebook</Link>{/snippet}
</Story>

<Story name="Long content">
  {#snippet template()}
    <div style="width:12rem;">
      <Link href="#long"
        >an_unbroken_name_that_has_no_spaces_and_must_wrap_inside_its_container</Link
      >
    </div>
  {/snippet}
</Story>
