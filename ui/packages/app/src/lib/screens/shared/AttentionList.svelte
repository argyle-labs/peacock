<script lang="ts">
  import { Card } from '@peacock/ui-kit';
  import type { Attention } from '$lib/proposed/plan';
  import { hrefOf } from '$lib/proposed/targets';
  import RemediationItem from './RemediationItem.svelte';

  let { items, linkTargets = true }: { items: Attention[]; linkTargets?: boolean } = $props();
</script>

{#if items.length}
  <div id="attention" tabindex="-1">
    <Card title="Needs attention">
      <ul class="sn-list" aria-label="Needs attention">
        {#each items as item (item.id)}
          <li class="item">
            <RemediationItem remediation={item} href={linkTargets ? hrefOf(item.target) : null} />
          </li>
        {/each}
      </ul>
    </Card>
  </div>
{/if}

<style>
  .item {
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--color-border);
  }
  .item:last-child {
    border-bottom: 0;
  }
</style>
