<script lang="ts">
  import {
    Badge,
    Button,
    Card,
    Icon,
    Modal,
    SegmentedControl,
    ToggleSwitch,
    type Tone,
  } from '@peacock/ui-kit';
  import Actions from '$lib/design/Actions.svelte';
  import Field from '$lib/design/Field.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Tabs from '$lib/design/Tabs.svelte';
  import { actions as act, design } from '$lib/design/source.svelte';
  import type { Grant, PersonStatus } from '$lib/design/types';

  const TABS = ['People', 'Groups'] as const;
  type Tab = (typeof TABS)[number];
  const STATUS: Record<PersonStatus, { label: string; tone: Tone }> = {
    active: { label: 'Active', tone: 'success' },
    invited: { label: 'Invited', tone: 'info' },
    pending: { label: 'Pending approval', tone: 'warning' },
    disabled: { label: 'Disabled', tone: 'neutral' },
  };
  const LEVELS: { label: string; value: Grant['level'] }[] = [
    { label: 'None', value: 'none' },
    { label: 'Use', value: 'use' },
    { label: 'Manage', value: 'manage' },
  ];

  let tab = $state<Tab>('People');
  let inviting = $state(false);
  let invited = $state<string | null>(null);
  let name = $state('');
  let email = $state('');
  let groupId = $state('');
  let vpn = $state(false);
  let openGroup = $state<string | null>(null);
  let activity = $state(false);

  const data = $derived(design());
  const group = $derived(data.groups.find(g => g.id === openGroup));
  const levelFor = (serviceId: string) =>
    group?.grants.find(g => g.serviceId === serviceId)?.level ?? 'none';

  function sendInvite(e: SubmitEvent) {
    e.preventDefault();
    act().invite(name, email, groupId, vpn);
    invited = name;
    name = '';
    email = '';
    groupId = '';
    vpn = false;
  }

  function closeInvite() {
    inviting = false;
    invited = null;
  }
</script>

<svelte:head><title>People · orca</title></svelte:head>

<PageHeader
  title="People"
  sub={`${String(data.people.length)} people · ${String(data.groups.length)} groups`}
>
  {#snippet actions()}<Button size="sm" variant="primary" onclick={() => (inviting = true)}
      >Invite</Button
    >{/snippet}
</PageHeader>
<Tabs
  tabs={TABS}
  value={tab}
  onchange={(t: Tab) => {
    tab = t;
    openGroup = null;
  }}
  label="People sections"
/>

{#if tab === 'People'}
  <Card title="People" count={data.people.length}>
    <Rows>
      {#each data.people as p (p.id)}
        <li>
          <span class="grow">
            <strong>{p.name}</strong>
            <span class="dim">{p.email} · {p.role} · last seen {p.lastSeen}</span>
            <span class="dim block"
              >{p.groups.map(id => data.groups.find(g => g.id === id)?.name ?? '').join(', ') ||
                'No groups'}</span
            >
          </span>
          <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
          {#if p.status === 'pending'}
            <Button
              size="sm"
              variant="primary"
              onclick={() => {
                act().setPersonStatus(p.id, 'active');
              }}>Approve</Button
            >
          {:else if p.status === 'disabled'}
            <Button
              size="sm"
              onclick={() => {
                act().setPersonStatus(p.id, 'active');
              }}>Enable</Button
            >
          {:else if p.role !== 'super-admin'}
            <Button
              size="sm"
              variant="ghost"
              onclick={() => {
                act().setPersonStatus(p.id, 'disabled');
              }}>Disable</Button
            >
          {/if}
        </li>
      {/each}
    </Rows>
  </Card>
{:else if group}
  <Card title={`${group.name} · access`}>
    {#snippet actions()}
      <Button size="sm" variant="ghost" onclick={() => (activity = !activity)}
        >{activity ? 'Hide activity' : 'Activity'}</Button
      >
      <Button size="sm" variant="ghost" onclick={() => (openGroup = null)}>All groups</Button>
    {/snippet}
    <Rows>
      {#each data.services as svc (svc.id)}
        <li>
          <Icon name={svc.icon} size={20} label="" />
          <span class="grow"><strong>{svc.app}</strong> <span class="dim">{svc.name}</span></span>
          <SegmentedControl
            items={LEVELS}
            value={levelFor(svc.id)}
            ariaLabel={`${group.name} access to ${svc.name}`}
            onchange={(l: Grant['level']) => {
              act().setGrant(group.id, svc.id, l);
            }}
          />
        </li>
      {/each}
    </Rows>
    {#if activity}
      <ul class="activity">
        {#each group.activity as line (line)}<li>{line}</li>{:else}<li>No changes yet.</li>{/each}
      </ul>
    {/if}
  </Card>
{:else}
  <Card title="Groups" count={data.groups.length}>
    <Rows>
      {#each data.groups as g (g.id)}
        <li>
          <span class="grow"
            ><strong>{g.name}</strong>
            <span class="dim"
              >{data.people.filter(p => p.groups.includes(g.id)).length} people · {g.grants.filter(
                x => x.level !== 'none',
              ).length} services{g.vpn ? ' · VPN' : ''}</span
            ></span
          >
          <Button size="sm" onclick={() => (openGroup = g.id)}>Edit access</Button>
        </li>
      {/each}
    </Rows>
  </Card>
{/if}

<Modal open={inviting} title="Invite someone" onclose={closeInvite}>
  {#if invited}
    <p class="ok" role="status">✓ Invite sent to {invited}.</p>
    <Actions><Button variant="primary" onclick={closeInvite}>Done</Button></Actions>
  {:else}
    <form onsubmit={sendInvite}>
      <Field label="Name"><input bind:value={name} required /></Field>
      <Field label="Email"><input type="email" bind:value={email} required /></Field>
      <Field label="Group">
        <select bind:value={groupId}>
          <option value="">No group</option>
          {#each data.groups as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
        </select>
      </Field>
      <div class="vpn">
        <ToggleSwitch checked={vpn} ariaLabel="VPN access" onchange={() => (vpn = !vpn)} /> VPN access
      </div>
      <Actions>
        <Button variant="ghost" onclick={closeInvite}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!name || !email}>Send invite</Button>
      </Actions>
    </form>
  {/if}
</Modal>

<style>
  .block {
    display: block;
  }
  .vpn {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .activity {
    margin: var(--space-3) 0 0;
    padding-left: var(--space-4);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .ok {
    color: var(--color-success);
  }
</style>
