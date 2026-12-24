<script lang="ts">
  import { Card } from '@peacock/ui-kit';
  import type { Block } from '$lib/proposed/page';
  import Actions from '../shared/Actions.svelte';
  import Facts from '../shared/Facts.svelte';
  import StatusBadge from '../shared/StatusBadge.svelte';
  import Txt from '../shared/Txt.svelte';
  import RowList from './RowList.svelte';

  let { blocks }: { blocks: Block[] } = $props();
</script>

{#each blocks as block (block.id)}
  <section class="block" aria-labelledby={`block-${block.id}`}>
    <Card>
      <div class="top">
        <h2 id={`block-${block.id}`}>{block.title}</h2>
        {#if block.kind !== 'capabilities'}<Actions actions={block.actions} size="xs" />{/if}
      </div>
      {#if block.kind === 'rows'}
        {#if block.rows.length}
          <RowList rows={block.rows} label={block.title} />
        {:else}
          <p class="sn-muted"><Txt value={block.empty} /></p>
        {/if}
      {:else if block.kind === 'facts'}
        <Facts facts={block.facts} label={block.title} />
      {:else if block.kind === 'capabilities'}
        <ul class="sn-list" aria-label={block.title}>
          {#each block.capabilities as capability (capability.id)}
            <li class="sn-row">
              <div class="sn-grow">
                <div class="sn-strong">{capability.label}</div>
                <div class="sn-dim"><Txt value={capability.detail} /></div>
              </div>
              <StatusBadge status={capability.status} />
            </li>
          {/each}
        </ul>
      {:else}
        <ol class="sn-list" aria-label={block.title}>
          {#each block.stages as stage (stage.id)}
            <li class="sn-row">
              <div class="sn-grow">
                <div class="sn-strong"><Txt value={stage.title} /></div>
                <div class="sn-dim"><Txt value={stage.detail} /></div>
              </div>
              <StatusBadge status={stage.status} />
            </li>
          {/each}
        </ol>
      {/if}
    </Card>
  </section>
{/each}

<style>
  .block {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  h2 {
    margin: 0;
    font-size: var(--text-base);
  }
</style>
