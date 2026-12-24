<script lang="ts">
  import { Badge, Button, Card, HealthBadge } from '@peacock/ui-kit';
  import type { Uuid } from '$lib/proposed/plan';
  import type { DiskList, DiskMedia } from '$lib/proposed/storage';
  import { scopedHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import { fmtBytes } from '$lib/utils/format';
  import Actions from '../shared/Actions.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import Facts from '../shared/Facts.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import ScopeChips from './ScopeChips.svelte';

  let { view }: { view: DiskList } = $props();

  let open = $state<Uuid | null>(null);

  const scopeHref = (id: Uuid | null) => scopedHref('/storage/disks', id);
  const media: Record<DiskMedia, string> = { hdd: 'HDD', ssd: 'SSD', nvme: 'NVMe' };
  const groups = $derived(
    view.scope.systems
      .map(system => ({ system, disks: view.disks.filter(d => d.system.id === system.id) }))
      .filter(group => group.disks.length),
  );
</script>

<ScreenHead
  title={view.scope.system
    ? [{ text: 'Disks on ' }, { ref: view.scope.system }]
    : [{ text: 'Disks' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<ScopeChips scope={view.scope} {scopeHref} />
<AttentionList items={view.attention} />

{#each groups as group (group.system.id)}
  <Card title={nameOf(group.system)}>
    <ul class="sn-list">
      {#each group.disks as disk (disk.id)}
        <li class="disk" id={`disk-${disk.id}`}>
          <div class="sn-row summary">
            <span class="sn-strong device">{disk.device}</span>
            <Badge>{media[disk.media]}</Badge>
            <span class="sn-muted">{fmtBytes(disk.sizeBytes)}</span>
            <div class="sn-grow">
              <div><Txt value={disk.headline} /></div>
              <div class="sn-dim">{disk.model}</div>
            </div>
            <HealthBadge health={disk.health} />
            <Button
              size="sm"
              variant="ghost"
              ariaExpanded={open === disk.id}
              ariaLabel={`Details for ${nameOf(disk.system)} ${disk.device}`}
              onclick={() => (open = open === disk.id ? null : disk.id)}
            >
              Details
            </Button>
          </div>
          {#if open === disk.id}
            <div class="detail">
              <Facts
                label={`Facts for ${disk.device}`}
                facts={[
                  { id: 'serial', label: 'Serial', value: [{ addr: disk.serial }] },
                  { id: 'by-id', label: 'Device path', value: [{ addr: disk.byIdPath }] },
                  ...disk.facts,
                ]}
              />
              <h3 class="sub">SMART</h3>
              <Facts label={`SMART for ${disk.device}`} facts={disk.smart} />
              {#if disk.uses.length}
                <h3 class="sub">Used by</h3>
                <ul class="uses">
                  {#each disk.uses as use (use.id)}<li><Txt value={use.name} /></li>{/each}
                </ul>
              {/if}
              <Actions actions={disk.actions} />
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </Card>
{/each}

<style>
  .disk {
    border-bottom: 1px solid var(--color-border);
  }
  .disk:last-child {
    border-bottom: 0;
  }
  .summary {
    border-bottom: 0;
  }
  .device {
    font-family: var(--font-mono);
    min-width: 72px;
  }
  .detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 0 0 var(--space-3) var(--space-3);
  }
  .sub {
    margin: 0;
    font-size: var(--text-sm);
  }
  .uses {
    margin: 0;
    padding-left: var(--space-4);
    font-size: var(--text-sm);
  }
</style>
