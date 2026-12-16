<script lang="ts">
  let { text }: { text: string } = $props();
</script>

<p class="empty">{text}</p>

<style>
  .empty {
    padding: var(--space-4);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
