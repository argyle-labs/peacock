<script lang="ts">
  import { ProgressBar } from '@peacock/ui-kit';
  import type { Row } from '$lib/proposed/page';
  import { hrefOf } from '$lib/proposed/targets';
  import Actions from '../shared/Actions.svelte';
  import RemediationItem from '../shared/RemediationItem.svelte';
  import SourceLine from '../shared/SourceLine.svelte';
  import StatusBadge from '../shared/StatusBadge.svelte';
  import Txt from '../shared/Txt.svelte';

  let { rows, label }: { rows: Row[]; label: string } = $props();
</script>

<ul class="sn-list" aria-label={label}>
  {#each rows as row (row.id)}
    <li class="row">
      <div class="sn-row">
        <div class="sn-grow">
          {#if row.link}
            <a class="sn-strong" href={hrefOf(row.link)}><Txt value={row.name} /></a>
          {:else}
            <span class="sn-strong"><Txt value={row.name} /></span>
          {/if}
          <div class="sn-dim"><Txt value={row.summary} /></div>
          {#if row.source}<SourceLine source={row.source} />{/if}
        </div>
        {#each row.badges as badge (badge.label)}<StatusBadge status={badge} />{/each}
        {#if row.progress}
          <div class="progress">
            <ProgressBar value={row.progress.percent} warn={100} crit={100} />
            <span class="sn-dim"><Txt value={row.progress.label} /></span>
          </div>
        {/if}
        {#if row.status}<StatusBadge status={row.status} />{/if}
        <Actions actions={row.actions} size="xs" />
      </div>
      {#if row.remediation}
        <div class="remedy"><RemediationItem remediation={row.remediation} /></div>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .row {
    border-bottom: 1px solid var(--color-border);
  }
  .row:last-child {
    border-bottom: 0;
  }
  .row :global(.sn-row) {
    border-bottom: 0;
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    width: 160px;
  }
  .remedy {
    padding: 0 0 var(--space-2) var(--space-3);
  }
</style>
