<script lang="ts">
  import { resolve } from '$app/paths';
  interface Props {
    label?: string;
  }
  let { label = 'orca' }: Props = $props();
</script>

<a class="brand" href={resolve('/')}>{label}</a>

<style>
  .brand {
    font-weight: var(--weight-semibold);
    letter-spacing: 0.04em;
    color: var(--color-text);
    text-decoration: none;
    margin-left: var(--space-2);
  }
</style>
