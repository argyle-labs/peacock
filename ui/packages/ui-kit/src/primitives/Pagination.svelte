<script lang="ts">
  import Button from './Button.svelte';

  interface Props {
    hasNext: boolean;
    hasPrevious: boolean;
    onnext: () => void;
    onprevious: () => void;
    ariaLabel?: string;
  }
  let { hasNext, hasPrevious, onnext, onprevious, ariaLabel = 'Pagination' }: Props = $props();
</script>

<nav class="pagination" aria-label={ariaLabel}>
  <Button disabled={!hasPrevious} onclick={onprevious}>Previous</Button>
  <Button disabled={!hasNext} onclick={onnext}>Next</Button>
</nav>

<style>
  .pagination {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
