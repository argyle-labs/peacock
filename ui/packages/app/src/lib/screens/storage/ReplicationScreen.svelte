<script lang="ts">
  import { Badge, Button, relTime, type Tone } from '@peacock/ui-kit';
  import type {
    ReplicationDetail,
    ReplicationEngine,
    ReplicationList,
    ReplicationState,
  } from '$lib/proposed/storage';
  import { fmtBytes } from '$lib/utils/format';
  import Card from '../shared/Card.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import ScopeChips from './ScopeChips.svelte';

  let {
    view,
    busy,
    scopeHref,
    onVerify,
    onPromote,
    onResolve,
  }: {
    view: ReplicationList;
    busy: boolean;
    scopeHref: (system: string | null) => string;
    onVerify: (pair: ReplicationDetail) => void;
    onPromote: (pair: ReplicationDetail) => void;
    onResolve: (pair: ReplicationDetail, conflictId: string, keep: 'a' | 'b' | 'both') => void;
  } = $props();

  let conflictsOpen = $state<string | null>(null);

  const engines: Record<ReplicationEngine, string> = {
    syncthing: 'Syncthing',
    zfs_send: 'ZFS send',
    rsync: 'rsync',
    pbs_sync: 'PBS sync',
  };
  const states: Record<ReplicationState, { label: string; tone: Tone }> = {
    in_sync: { label: 'in sync', tone: 'success' },
    behind: { label: 'syncing', tone: 'info' },
    paused: { label: 'paused', tone: 'neutral' },
    error: { label: 'error', tone: 'error' },
    conflicts: { label: 'conflicts', tone: 'warning' },
  };
</script>

<PageHead
  title={view.scope.system ? `Replication on ${view.scope.system.name}` : 'Replication'}
  health={view.health}
  headline={view.headline}
/>
<ScopeChips scope={view.scope} {scopeHref} />

{#each view.pairs as pair (pair.id)}
  <Card
    title={`${pair.name}: ${pair.a.system.name} ${pair.mode === 'two_way' ? '↔' : '→'} ${pair.b.system.name}`}
  >
    {#snippet trailing()}
      <Badge>{engines[pair.engine]} · {pair.mode === 'two_way' ? 'two-way' : 'one-way'}</Badge>
      <Badge tone={states[pair.state].tone}>{states[pair.state].label}</Badge>
    {/snippet}
    <p class="sn-strong headline">{pair.headline}</p>
    <dl class="facts">
      <dt>Active</dt>
      <dd>
        {pair.a.system.name} · serves {pair.mountsServed}
        {pair.mountsServed === 1 ? 'mount' : 'mounts'}
      </dd>
      <dt>Standby</dt>
      <dd>{pair.b.system.name}</dd>
      <dt>Last sync</dt>
      <dd>{relTime(pair.lastSyncMs).text}</dd>
      {#if pair.behindFiles}
        <dt>Behind</dt>
        <dd>{pair.behindFiles.toLocaleString('en-US')} files · {fmtBytes(pair.behindBytes)}</dd>
      {/if}
      <dt>Verified</dt>
      <dd>
        {pair.lastVerify
          ? `${relTime(pair.lastVerify.atMs).text}: ${pair.lastVerify.detail}`
          : 'Awaiting the first verify'}
      </dd>
      <dt>Deletes</dt>
      <dd>
        {pair.deletesOnTarget ? 'Mirrored to the standby' : 'The standby keeps deleted files'}
      </dd>
    </dl>
    <div class="sn-actions">
      <Button
        size="sm"
        disabled={busy}
        onclick={() => {
          onVerify(pair);
        }}
        ariaLabel={`Verify ${pair.name}`}
      >
        Verify
      </Button>
      <Button
        size="sm"
        variant="primary"
        disabled={busy}
        onclick={() => {
          onPromote(pair);
        }}
      >
        Promote {pair.b.system.name}
      </Button>
      {#if pair.conflicts}
        <Button
          size="sm"
          variant="ghost"
          ariaExpanded={conflictsOpen === pair.id}
          onclick={() => (conflictsOpen = conflictsOpen === pair.id ? null : pair.id)}
        >
          Resolve {pair.conflicts} conflicts
        </Button>
      {/if}
    </div>
    {#if conflictsOpen === pair.id && pair.conflictList.length}
      <ul class="sn-list">
        {#each pair.conflictList as conflict (conflict.id)}
          <li class="sn-row">
            <div class="sn-grow">
              <div class="sn-strong path">{conflict.path}</div>
              <div class="sn-dim">
                {pair.a.system.name}: {fmtBytes(conflict.aSize)}, {relTime(conflict.aModifiedMs)
                  .text}
                · {pair.b.system.name}: {fmtBytes(conflict.bSize)}, {relTime(conflict.bModifiedMs)
                  .text}
              </div>
            </div>
            <div class="sn-actions">
              <Button
                size="xs"
                onclick={() => {
                  onResolve(pair, conflict.id, 'a');
                }}>Keep {pair.a.system.name}</Button
              >
              <Button
                size="xs"
                onclick={() => {
                  onResolve(pair, conflict.id, 'b');
                }}>Keep {pair.b.system.name}</Button
              >
              <Button
                size="xs"
                variant="ghost"
                onclick={() => {
                  onResolve(pair, conflict.id, 'both');
                }}>Keep both</Button
              >
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </Card>
{/each}

<style>
  .headline {
    margin: 0;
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
  .path {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
</style>
