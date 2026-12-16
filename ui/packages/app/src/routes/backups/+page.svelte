<script lang="ts">
  import { resolve } from '$app/paths';
  import { Button, Card, Icon, Modal } from '@peacock/ui-kit';
  import Actions from '$lib/design/Actions.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import StatusBadge from '$lib/design/StatusBadge.svelte';
  import Stepper from '$lib/design/Stepper.svelte';
  import Tabs from '$lib/design/Tabs.svelte';
  import { serviceHref, systemHref } from '$lib/design/links';
  import { actions as act, design } from '$lib/design/source.svelte';
  import type { BackupTarget, Status } from '$lib/design/types';

  const TABS = ['Coverage', 'Schedules', 'Destinations'] as const;
  type Tab = (typeof TABS)[number];
  const STEPS = ['Choose backup', 'Choose target', 'Review', 'Restore'] as const;
  const RANK: Status[] = ['Failed', 'Warning', 'Info', 'Idle', 'Planned', 'Healthy'];

  let tab = $state<Tab>('Coverage');
  let restoring = $state<string | null>(null);
  let step = $state(0);
  let backupId = $state('');
  let targetId = $state('');

  const data = $derived(design());
  const owners = $derived([
    ...data.services.map(o => ({ o, href: serviceHref(o.id), sub: o.app })),
    ...data.systems
      .filter(s => s.kind === 'host')
      .map(o => ({ o, href: systemHref(o.id), sub: o.os })),
  ]);
  const worst = (bs: BackupTarget[]): Status =>
    RANK.find(r => bs.some(b => b.status === r)) ?? 'Warning';
  const all = $derived(owners.flatMap(({ o }) => o.backups.map(b => ({ o, b }))));
  const schedules = $derived([...new Set(all.map(x => x.b.schedule))]);
  const destinations = $derived([...new Set(all.map(x => x.b.destination))]);
  const subject = $derived(owners.find(x => x.o.id === restoring)?.o);
  const targets = $derived(data.systems.filter(s => s.kind === 'host' || s.kind === 'lxc'));

  function openRestore(id: string) {
    restoring = id;
    step = 0;
    backupId = '';
    targetId = '';
  }

  function restore() {
    if (!restoring) return;
    act().restore(restoring, backupId, targetId);
    step = 3;
  }
</script>

<svelte:head><title>Backups · orca</title></svelte:head>

<PageHeader
  title="Backups"
  sub={`${String(all.length)} backups · ${String(all.filter(x => x.b.status === 'Failed').length)} failed`}
/>
<Tabs tabs={TABS} value={tab} onchange={(t: Tab) => (tab = t)} label="Backup sections" />

{#if tab === 'Coverage'}
  <Card title="Coverage" count={owners.length}>
    <Rows>
      {#each owners as { o, href, sub } (o.id)}
        <li>
          <Icon name={o.icon} size={22} label="" />
          <span class="grow">
            <a {href}>{o.name}</a> <span class="dim">{sub}</span>
            <span class="dim block"
              >{o.backups.map(b => `${b.name}: ${b.schedule}, last ${b.lastRun}`).join(' · ') ||
                "orca doesn't report backup schedules yet"}</span
            >
          </span>
          <StatusBadge status={o.backups.length ? worst(o.backups) : 'Idle'} />
          {#if o.backups[0]}
            {@const first = o.backups[0]}
            <Button
              size="sm"
              disabled={first.state === 'running'}
              onclick={() => {
                act().runBackup(o.id, first.id);
              }}>{first.state === 'running' ? 'Running…' : 'Back up now'}</Button
            >
            <Button
              size="sm"
              variant="ghost"
              onclick={() => {
                openRestore(o.id);
              }}>Restore…</Button
            >
          {/if}
        </li>
      {/each}
    </Rows>
  </Card>
{:else if tab === 'Schedules'}
  <Card title="Schedules" count={schedules.length}>
    <Rows>
      {#each schedules as s (s)}
        <li>
          <span class="grow"
            ><strong>{s}</strong>
            <span class="dim"
              >{all
                .filter(x => x.b.schedule === s)
                .map(x => x.o.name)
                .join(', ')}</span
            ></span
          >
        </li>
      {/each}
    </Rows>
  </Card>
{:else}
  <Card title="Destinations" count={destinations.length}>
    <Rows>
      {#each destinations as d (d)}
        {@const here = all.filter(x => x.b.destination === d)}
        <li>
          <span class="grow"
            ><strong>{d}</strong> <span class="dim">{here.length} backups</span></span
          >
          <StatusBadge status={worst(here.map(x => x.b))} />
        </li>
      {/each}
    </Rows>
  </Card>
{/if}

<Modal
  open={restoring !== null}
  title={`Restore ${subject?.name ?? ''}`}
  onclose={() => (restoring = null)}
>
  <Stepper steps={STEPS} current={step} />
  {#if step === 0 && subject}
    <Rows>
      {#each subject.backups as b (b.id)}
        <li>
          <label class="grow"
            ><input type="radio" name="backup" value={b.id} bind:group={backupId} />
            {b.name} <span class="dim">{b.destination} · {b.lastRun}</span></label
          >
        </li>
      {/each}
    </Rows>
    <Actions>
      <Button variant="ghost" onclick={() => (restoring = null)}>Cancel</Button>
      <Button variant="primary" disabled={!backupId} onclick={() => (step = 1)}>Next</Button>
    </Actions>
  {:else if step === 1}
    <Rows>
      {#each targets as t (t.id)}
        <li>
          <label class="grow"
            ><input type="radio" name="target" value={t.id} bind:group={targetId} />
            {t.name} <span class="dim">{t.os}</span></label
          >
        </li>
      {/each}
    </Rows>
    <Actions>
      <Button variant="ghost" onclick={() => (step = 0)}>Back</Button>
      <Button variant="primary" disabled={!targetId} onclick={() => (step = 2)}>Next</Button>
    </Actions>
  {:else if step === 2}
    <p>
      Restore <strong>{subject?.backups.find(b => b.id === backupId)?.name}</strong> of
      <strong>{subject?.name}</strong>
      to <strong>{targets.find(t => t.id === targetId)?.name}</strong>. Checksums are verified
      before anything is replaced.
    </p>
    <Actions>
      <Button variant="ghost" onclick={() => (step = 1)}>Back</Button>
      <Button variant="danger" onclick={restore}>Restore</Button>
    </Actions>
  {:else}
    <p class="ok" role="status">
      ✓ Restore started. Follow it on <a href={resolve('/jobs')}>Jobs</a>.
    </p>
    <Actions><Button variant="primary" onclick={() => (restoring = null)}>Done</Button></Actions>
  {/if}
</Modal>

<style>
  .block {
    display: block;
  }
  .ok {
    color: var(--color-success);
  }
</style>
