<script lang="ts">
  import { Badge, Button, type Tone } from '@peacock/ui-kit';
  import type {
    MigrationItem,
    MigrationItemKind,
    MigrationOption,
    MigrationStage,
    MigrationView,
  } from '$lib/proposed/network';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import PageHead from '../shared/PageHead.svelte';

  let {
    options,
    view,
    busy,
    error,
    onExport,
    onStage,
    onCutover,
    onRollback,
  }: {
    options: MigrationOption[];
    view: MigrationView | null;
    busy: boolean;
    error: string | null;
    onExport: (option: MigrationOption, to: string) => void;
    onStage: () => void;
    onCutover: () => void;
    onRollback: () => void;
  } = $props();

  let chosen = $state(0);

  const kinds: Record<MigrationItemKind, string> = {
    dhcp_reservation: 'DHCP reservations',
    static_route: 'Static routes',
    port_forward: 'Port forwards',
    firewall_rule: 'Firewall rules',
    vlan: 'VLANs',
    dns_rewrite: 'DNS rewrites',
    blocklist: 'Blocklists',
  };
  const statuses: Record<MigrationItem['status'], { label: string; tone: Tone }> = {
    same: { label: 'same', tone: 'success' },
    mapped: { label: 'mapped', tone: 'info' },
    refused: { label: 'stays on the source', tone: 'warning' },
  };
  const stageTone: Record<MigrationStage['state'], Tone> = {
    done: 'success',
    current: 'accent',
    next: 'neutral',
  };
  const current = $derived(view?.stages.find(stage => stage.state === 'current')?.id ?? null);
  const finished = $derived(view?.stages.every(stage => stage.state === 'done') === true);
</script>

<PageHead
  title="Migrate a provider"
  health={view?.rolledBack ? 'warn' : 'ok'}
  headline={view?.headline ??
    'Move items between providers of the same kind, with a staged cut-over and rollback'}
/>

{#if view}
  <ol class="stages" aria-label="Migration stages">
    {#each view.stages as stage (stage.id)}
      <li class:current={stage.state === 'current'}>
        <Badge tone={stageTone[stage.state]}>{stage.title}</Badge>
        <span class="sn-dim">{stage.detail}</span>
      </li>
    {/each}
  </ol>
{/if}

{#if !view}
  <Card title="Choose what to move">
    <ul class="sn-list">
      {#each options as option, i (option.family)}
        <li class="sn-row">
          <label class="choice">
            <input type="radio" name="family" value={i} bind:group={chosen} />
            <span class="sn-strong">{option.label}</span>
          </label>
          <span class="sn-muted sn-grow">
            {option.from.product} ({option.from.name}) → {option.to
              .map(t => `${t.product} (${t.name})`)
              .join(', ')}
          </span>
          <span class="sn-dim">{option.kinds.map(kind => kinds[kind]).join(', ')}</span>
        </li>
      {/each}
    </ul>
    <div class="sn-actions">
      <Button
        variant="primary"
        disabled={busy || !options[chosen]}
        onclick={() => {
          const option = options[chosen];
          const to = option?.to[0];
          if (option && to) onExport(option, to.name);
        }}
      >
        Export and compare
      </Button>
    </div>
  </Card>
{:else}
  <Card title={`${view.from.product} → ${view.to.product}`}>
    {#snippet trailing()}
      <Badge tone="success">{view.same} same</Badge>
      <Badge tone="info">{view.mapped} mapped</Badge>
      <Badge tone="warning">{view.refused} stay on the source</Badge>
    {/snippet}
    <ul class="sn-list">
      {#each view.items as item (item.id)}
        <li class="sn-row">
          <Badge>{kinds[item.kind]}</Badge>
          <div class="sn-grow">
            <div class="sn-strong">{item.name}</div>
            <div class="sn-dim">
              <Addr value={item.source} /> → {#if item.target}<Addr
                  value={item.target}
                />{:else}{view.from.name} keeps it{/if}
            </div>
            {#if item.note}<div class="sn-muted">{item.note}</div>{/if}
          </div>
          <Badge tone={statuses[item.status].tone}>{statuses[item.status].label}</Badge>
        </li>
      {/each}
    </ul>
    <p class="sn-dim">
      Capability report: mapped items change shape on {view.to.product}; the rest move as they are.
    </p>
    {#if error}<p class="sn-error" role="alert">{error}</p>{/if}
    <div class="sn-actions">
      {#if current === 'review'}
        <Button variant="primary" disabled={busy} onclick={onStage}>Stage on {view.to.name}</Button>
      {:else if current === 'cutover'}
        <Button variant="danger" disabled={busy} onclick={onCutover}
          >Cut over to {view.to.name}</Button
        >
      {/if}
      {#if finished}
        <Button variant="danger" disabled={busy} onclick={onRollback}
          >Roll back to {view.from.name}</Button
        >
      {/if}
    </div>
    <p class="sn-dim">Rollback: {view.rollback}</p>
  </Card>
{/if}

<style>
  .stages {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .stages li {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: 220px;
  }
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
