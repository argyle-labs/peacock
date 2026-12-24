<script lang="ts">
  import type { DeclaredSource } from '$lib/proposed/plan';
  import { relTime } from '$lib/utils/format';
  import Addr from './Addr.svelte';
  import StatusBadge from './StatusBadge.svelte';

  let { source }: { source: DeclaredSource } = $props();
</script>

<span class="source">
  meerkat <Addr value={source.path} /> · {source.commit} · {relTime(source.changedAt, 'ms').text}
  {#if source.drift}<StatusBadge status={source.drift} />{/if}
</span>

<style>
  .source {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    color: var(--color-text-dim);
    font-size: var(--text-xs);
  }
</style>
