<script lang="ts">
  import { Badge, Button } from '@peacock/ui-kit';
  import type { DiskActionKind, DiskList, DiskMedia, DiskView } from '$lib/proposed/storage';
  import { fmtBytes } from '$lib/utils/format';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import HealthBadge from '../shared/HealthBadge.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import ScopeChips from './ScopeChips.svelte';

  let {
    view,
    scopeHref,
    onAction,
  }: {
    view: DiskList;
    scopeHref: (system: string | null) => string;
    onAction: (disk: DiskView, action: DiskActionKind) => void;
  } = $props();

  let open = $state<string | null>(null);

  const media: Record<DiskMedia, string> = { hdd: 'HDD', ssd: 'SSD', nvme: 'NVMe' };
  const groups = $derived(
    view.scope.systems
      .map(system => ({ system, disks: view.disks.filter(d => d.system.id === system.id) }))
      .filter(group => group.disks.length),
  );
</script>

<PageHead
  title={view.scope.system ? `Disks on ${view.scope.system.name}` : 'Disks'}
  health={view.health}
  headline={view.headline}
/>
<ScopeChips scope={view.scope} {scopeHref} />

{#each groups as group (group.system.id)}
  <Card title={group.system.name}>
    <ul class="sn-list">
      {#each group.disks as disk (disk.id)}
        <li class="disk">
          <div class="sn-row summary">
            <span class="sn-strong device">{disk.device}</span>
            <Badge>{media[disk.media]}</Badge>
            <span class="sn-muted">{fmtBytes(disk.sizeBytes)}</span>
            <div class="sn-grow">
              <div>{disk.headline}</div>
              <div class="sn-dim">{disk.model}{disk.filesystem ? ` · ${disk.filesystem}` : ''}</div>
            </div>
            <HealthBadge health={disk.health} />
            <Button
              size="sm"
              variant="ghost"
              ariaExpanded={open === disk.id}
              ariaLabel={`Details for ${disk.system.name} ${disk.device}`}
              onclick={() => (open = open === disk.id ? null : disk.id)}
            >
              Details
            </Button>
          </div>
          {#if open === disk.id}
            <div class="detail">
              <dl class="facts">
                <dt>Role</dt>
                <dd>{disk.role}</dd>
                <dt>Serial</dt>
                <dd><Addr value={disk.serial} /></dd>
                <dt>SMART</dt>
                <dd>{disk.smart.lastTest ?? 'Untested'}</dd>
                <dt>Temperature</dt>
                <dd>
                  {disk.smart.temperatureC
                    ? `${String(disk.smart.temperatureC)} °C`
                    : 'Virtual disk'}
                </dd>
                <dt>Pending sectors</dt>
                <dd>{disk.smart.pending}</dd>
                <dt>Trend</dt>
                <dd>{disk.smart.trend}</dd>
                <dt>Used by</dt>
                <dd>{disk.uses.length ? disk.uses.map(u => u.name).join(', ') : 'Unassigned'}</dd>
              </dl>
              <div class="sn-actions">
                {#each disk.actions.filter(a => a.allowed) as action (action.action)}
                  <Button
                    size="sm"
                    variant={action.destructive ? 'danger' : 'secondary'}
                    onclick={() => {
                      onAction(disk, action.action);
                    }}
                  >
                    {action.label}
                  </Button>
                {/each}
              </div>
              {#each disk.actions.filter(a => !a.allowed && a.reason) as action (action.action)}
                <p class="sn-dim">{action.label}: {action.reason}</p>
              {/each}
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
  }
</style>
