<script lang="ts">
  import { ProgressBar } from '@peacock/ui-kit';
  import type { Target } from '$lib/proposed/plan';
  import type { StoragePlatform, StorageOverview } from '$lib/proposed/storage';
  import { fmtBytes } from '$lib/utils/format';
  import Card from '../shared/Card.svelte';
  import HealthBadge from '../shared/HealthBadge.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import Tiles from '../shared/Tiles.svelte';
  import ScopeChips from './ScopeChips.svelte';

  let {
    view,
    hrefOf,
    scopeHref,
  }: {
    view: StorageOverview;
    hrefOf: (target: Target) => string;
    scopeHref: (system: string | null) => string;
  } = $props();

  const platforms: Record<StoragePlatform, string> = {
    unraid: 'Unraid',
    proxmox: 'Proxmox',
    linux: 'Linux',
  };
</script>

<PageHead
  title={view.scope.system ? `Storage on ${view.scope.system.name}` : 'Storage'}
  health={view.health}
  headline={view.headline}
/>
<ScopeChips scope={view.scope} {scopeHref} />
<Tiles tiles={view.tiles} {hrefOf} />

{#if view.attention.length}
  <Card title="Needs attention">
    <ul class="sn-list">
      {#each view.attention as item (item.id)}
        <li class="sn-row">
          <HealthBadge health={item.health} />
          <div class="sn-grow">
            <div class="sn-strong">{item.title}</div>
            <div class="sn-muted">{item.detail}</div>
          </div>
          {#if item.action}<a class="sn-link" href={hrefOf(item.target)}>{item.action}</a>{/if}
        </li>
      {/each}
    </ul>
  </Card>
{/if}

<Card title="Systems">
  <ul class="sn-list">
    {#each view.systems as row (row.system.id)}
      <li class="sn-row">
        <div class="sn-grow">
          <a class="sn-strong" href={scopeHref(row.system.id)}>{row.system.name}</a>
          <div class="sn-dim">
            {platforms[row.platform]} · {row.disks} disks · {row.mounts} mounts
          </div>
        </div>
        <div class="capacity">
          <ProgressBar value={row.totalBytes ? (row.usedBytes / row.totalBytes) * 100 : 0} />
          <span class="sn-dim">{fmtBytes(row.usedBytes)} of {fmtBytes(row.totalBytes)}</span>
        </div>
        <div class="sn-grow">
          <HealthBadge health={row.health} />
          <span class="sn-muted">{row.headline}</span>
        </div>
      </li>
    {/each}
  </ul>
</Card>

<Card title="How storage connects">
  <ol class="sn-list">
    {#each view.flows as flow, i (i)}
      <li class="flow">
        <span class="node">{flow.disk}</span>
        <span class="arrow" aria-hidden="true">→</span>
        <span class="node">{flow.share}</span>
        <span class="arrow" aria-hidden="true">→</span>
        <span class="node">{flow.mount}</span>
        <span class="arrow" aria-hidden="true">→</span>
        <span class="node">{flow.consumers.join(', ')}</span>
      </li>
    {/each}
  </ol>
  <p class="sn-dim">
    Disks hold shares, hosts mount shares, and mounts feed LXCs, VMs and containers.
  </p>
</Card>

<style>
  .capacity {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    width: 180px;
  }
  .flow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .node {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    background: var(--color-bg);
  }
  .arrow {
    color: var(--color-text-dim);
  }
</style>
