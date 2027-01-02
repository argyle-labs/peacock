<script lang="ts">
  import { resolve } from '$app/paths';

  let { label = 'orca' }: { label?: string } = $props();
</script>

<a class="brand" href={resolve('/')}>{label}</a>

<style>
  .brand {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--tap-min);
    min-height: var(--tap-min);
    font-weight: var(--weight-semibold);
    letter-spacing: 0.04em;
    color: var(--color-text);
    text-decoration: none;
    margin-left: var(--space-2);
  }
</style>
