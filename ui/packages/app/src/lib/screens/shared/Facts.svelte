<script lang="ts">
  import type { Fact } from '$lib/proposed/plan';
  import Txt from './Txt.svelte';

  let { facts, label }: { facts: Fact[]; label?: string | undefined } = $props();
</script>

{#if facts.length}
  <dl class="facts" aria-label={label}>
    {#each facts as fact (fact.id)}
      <dt>{fact.label}</dt>
      <dd><Txt value={fact.value} /></dd>
    {/each}
  </dl>
{/if}

<style>
  .facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    font-size: var(--text-sm);
  }
  dt {
    color: var(--color-text-muted);
  }
  dd {
    margin: 0;
    min-width: 0;
  }
</style>
