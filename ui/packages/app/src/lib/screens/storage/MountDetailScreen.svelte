<script lang="ts">
  import { Badge, Button, SegmentedControl } from '@peacock/ui-kit';
  import type { ContextKind, MountDetail, MountSource, SourceProbe } from '$lib/proposed/storage';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import RankedList from '../shared/RankedList.svelte';
  import Timeline from '../shared/Timeline.svelte';
  import { contextKind, mountHealth, sourceState } from './mountLabels';

  let {
    view,
    probes,
    busy,
    contextError,
    onRank,
    onProbe,
    onFailover,
    onContext,
    onRepair,
  }: {
    view: MountDetail;
    probes: Record<string, SourceProbe>;
    busy: boolean;
    contextError: string | null;
    onRank: (order: string[]) => void;
    onProbe: (source: MountSource) => void;
    onFailover: (source: MountSource) => void;
    onContext: (kind: ContextKind, name: string, path: string) => void;
    onRepair: () => void;
  } = $props();

  let order = $derived(view.sources.map(source => source.id));
  let kind = $state<ContextKind>('lxc');
  let contextName = $state('');
  let contextPath = $state('');

  const ranked = $derived(
    order
      .map(id => view.sources.find(source => source.id === id))
      .filter((source): source is MountSource => source !== undefined),
  );
  const reordered = $derived(order.join() !== view.sources.map(source => source.id).join());
  const kinds = $derived(
    (['host', 'lxc', 'docker', 'vm'] as const).map(value => ({ label: contextKind[value], value })),
  );
  const options = $derived(view.contextOptions.filter(option => option.kind === kind));

  $effect(() => {
    const first = options[0];
    contextName = first?.name ?? '';
    contextPath = first?.path ?? view.target;
  });

  function chooseKind(value: ContextKind) {
    kind = value;
  }

  function nameOf(source: MountSource): string {
    return source.server.name;
  }

  function reorder(ids: string[]) {
    order = ids;
  }

  function submitContext(e: SubmitEvent) {
    e.preventDefault();
    onContext(kind, contextName, contextPath);
  }
</script>

<PageHead
  title={`${view.name} on ${view.host.name}`}
  subtitle={`${view.target} · share ${view.share.name} · ${view.protocol === 'nfs4' ? 'NFS 4.2' : 'SMB 3.1.1'}`}
  health={view.overall}
  headline={view.headline}
>
  {#snippet actions()}
    <Badge tone={mountHealth[view.health].tone}>{mountHealth[view.health].label}</Badge>
    {#if view.health === 'write_denied'}
      <Button variant="primary" disabled={busy} onclick={onRepair}>Repair permissions</Button>
    {/if}
  {/snippet}
</PageHead>

<div class="sn-grid">
  <Card title="Sources">
    {#snippet trailing()}
      <Button
        size="sm"
        variant="primary"
        disabled={!reordered || busy}
        onclick={() => {
          onRank(order);
        }}
      >
        Save order
      </Button>
    {/snippet}
    <p class="sn-dim">
      Drag to rank. orca mounts the first live source and fails over down the list. The order
      applies to all {view.placements} mounts of share {view.share.name}.
    </p>
    <RankedList
      items={ranked}
      label={`Sources of share ${view.share.name}`}
      {nameOf}
      onreorder={reorder}
    >
      {#snippet row(source: MountSource)}
        <div class="source">
          <div class="line">
            <span class="sn-strong">{source.server.name}</span>
            <Badge tone={sourceState[source.state].tone}>{sourceState[source.state].label}</Badge>
            {#if source.latencyMs !== null}<span class="sn-dim">{source.latencyMs} ms</span>{/if}
          </div>
          <Addr value={`${source.address}:${source.path}`} />
          {#if source.replication}<span class="sn-dim">{source.replication}</span>{/if}
          <div class="sn-actions">
            <Button
              size="xs"
              onclick={() => {
                onProbe(source);
              }}
              ariaLabel={`Test ${source.server.name}`}
            >
              Test
            </Button>
            {#if source.state !== 'active'}
              <Button
                size="xs"
                onclick={() => {
                  onFailover(source);
                }}
                ariaLabel={`Use ${source.server.name} now`}
              >
                Use now
              </Button>
            {/if}
          </div>
          {#if probes[source.id]}
            <p class="probe" role="status">{probes[source.id]?.detail}</p>
          {/if}
        </div>
      {/snippet}
    </RankedList>
    {#each view.suggestions as suggestion (suggestion.server.id)}
      <div class="suggestion">
        <span class="sn-muted">Equivalent source: {suggestion.server.name}</span>
        <Addr value={`${suggestion.address}:${suggestion.path}`} />
        <span class="sn-dim">{suggestion.reason}</span>
      </div>
    {/each}
    <details class="sn-details">
      <summary>Advanced</summary>
      <dl class="facts">
        <dt>Options</dt>
        <dd><Addr value={view.options} /></dd>
        <dt>Credential</dt>
        <dd>{view.credentialRef ?? 'Anonymous (NFS host access)'}</dd>
        <dt>Failover</dt>
        <dd>
          {view.policy.failover ? 'On, down the ranked sources' : 'Pinned to the first source'}
        </dd>
        <dt>Fail back</dt>
        <dd>
          {view.policy.returnToPrimary
            ? 'To the first source once it is live'
            : 'Stays on the current source'}
        </dd>
        <dt>Aggression</dt>
        <dd>
          {view.policy.aggression === 'safe'
            ? 'Safe: waits for idle before a remount'
            : 'Force: remounts under load'}
        </dd>
      </dl>
    </details>
  </Card>

  <Card title="Used by">
    <ul class="sn-list">
      {#each view.contexts as context (context.kind + context.name)}
        <li class="sn-row">
          <Badge tone="info">{contextKind[context.kind]}</Badge>
          <div class="sn-grow">
            <div class="sn-strong">{context.name}</div>
            <div class="sn-dim"><Addr value={context.effective} /></div>
          </div>
          <Badge tone={context.live ? 'success' : 'warning'}
            >{context.live ? 'live' : 'pending'}</Badge
          >
        </li>
      {/each}
    </ul>
    <h3 class="sub">Use in another context</h3>
    <form class="sn-form" onsubmit={submitContext} aria-label="Use in another context">
      <SegmentedControl items={kinds} value={kind} onchange={chooseKind} ariaLabel="Context kind" />
      <label class="sn-field">
        {contextKind[kind]}
        <select bind:value={contextName} disabled={!options.length}>
          {#each options as option (option.name)}
            <option value={option.name}>{option.name}</option>
          {/each}
        </select>
      </label>
      <label class="sn-field">
        Path inside
        <input bind:value={contextPath} />
      </label>
      <Button type="submit" disabled={!options.length || busy}>Preview</Button>
    </form>
    {#if !options.length}
      <p class="sn-dim">Every {contextKind[kind]} on {view.host.name} already uses this mount.</p>
    {/if}
    {#if contextError}<p class="sn-error" role="alert">{contextError}</p>{/if}
  </Card>
</div>

<Card title="Timeline">
  <Timeline events={view.events} />
</Card>

<style>
  .sub {
    margin: var(--space-2) 0 0;
    font-size: var(--text-sm);
  }
  .source {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .probe {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--color-success);
  }
  .suggestion {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-md);
  }
  .facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: var(--space-2) 0 0;
    font-size: var(--text-sm);
  }
  dt {
    color: var(--color-text-muted);
  }
  dd {
    margin: 0;
  }
</style>
