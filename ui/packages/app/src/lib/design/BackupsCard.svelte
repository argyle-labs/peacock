<script lang="ts">
  import { Button, Card, Spinner } from '@peacock/ui-kit';
  import { actions } from './source.svelte';
  import Rows from './Rows.svelte';
  import StatusBadge from './StatusBadge.svelte';
  import type { BackupTarget } from './types';

  let { ownerId, backups }: { ownerId: string; backups: BackupTarget[] } = $props();

  let editing = $state<string | null>(null);
  let schedule = $state('');
  let retention = $state('');

  function edit(b: BackupTarget) {
    editing = b.id;
    schedule = b.schedule;
    retention = b.retention;
  }

  function save(id: string) {
    actions().saveBackup(ownerId, id, schedule, retention);
    editing = null;
  }
</script>

<Card title="Backup targets" count={backups.length}>
  <Rows>
    {#each backups as b (b.id)}
      <li>
        <span class="grow">
          <strong>{b.name}</strong>
          <span class="dim">→ {b.destination}</span>
          {#if editing === b.id}
            <span class="form">
              <label>Schedule <input bind:value={schedule} /></label>
              <label>Retention <input bind:value={retention} /></label>
            </span>
          {:else}
            <span class="dim block">{b.schedule} · {b.retention} · last run {b.lastRun}</span>
          {/if}
        </span>
        {#if b.state === 'running'}
          <span class="dim"><Spinner size={12} /> Running…</span>
        {:else}
          <StatusBadge status={b.status} />
        {/if}
        {#if editing === b.id}
          <Button size="sm" variant="primary" onclick={() => { save(b.id); }}>Save</Button>
          <Button size="sm" variant="ghost" onclick={() => (editing = null)}>Cancel</Button>
        {:else}
          <Button size="sm" variant="ghost" onclick={() => { edit(b); }}>Edit</Button>
          <Button
            size="sm"
            disabled={b.state === 'running'}
            onclick={() => { actions().runBackup(ownerId, b.id); }}>Run now</Button
          >
        {/if}
      </li>
    {/each}
  </Rows>
</Card>

<style>
  .block {
    display: block;
  }
  .form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  label {
    display: flex;
    flex-direction: column;
    font-size: var(--text-xs);
    color: var(--color-text-dim);
  }
  input {
    width: 12rem;
    max-width: 100%;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
</style>
