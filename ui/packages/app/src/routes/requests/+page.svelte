<script lang="ts">
  import { Badge, Button, Card, Icon } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Stack from '$lib/design/Stack.svelte';
  import { currentUser } from '$lib/design/currentUser.svelte';
  import { actions, design, personName } from '$lib/design/source.svelte';
  import type { AccessRequest } from '$lib/design/types';

  const data = $derived(design());
  const me = $derived(currentUser());
  const mine = $derived((me ? data.myServices[me.id] : undefined) ?? []);
  const myRequests = $derived(data.requests.filter(r => r.user === me?.id));
  const queue = $derived(data.requests.filter(r => r.status === 'pending'));
  const serviceOf = (id: string) => data.services.find(s => s.id === id);
  const describe = (r: AccessRequest) =>
    r.kind === 'access' ? `Access to ${serviceOf(r.target)?.app ?? r.target}` : `New media type: ${r.target}`;

  let howTo = $state<string | null>(null);
  let mediaType = $state('');
  let note = $state('');
  let sent = $state(false);

  function requestType(e: SubmitEvent) {
    e.preventDefault();
    if (!me || !mediaType) return;
    actions().requestMediaType(me.id, mediaType, note);
    mediaType = '';
    note = '';
    sent = true;
  }
</script>

<svelte:head><title>My services & requests · orca</title></svelte:head>

<PageHeader title="My services & requests" />

<Stack>
  {#if me?.admin}
    <Card title="Waiting for approval" count={queue.length}>
      {#if queue.length === 0}
        <Empty text="No requests waiting." />
      {:else}
        <Rows>
          {#each queue as r (r.id)}
            <li>
              <span class="grow">
                <strong>{personName(r.user)}</strong> · {describe(r)}
                <span class="dim block">{r.note ? `“${r.note}” · ` : ''}{r.at}</span>
              </span>
              <Button size="sm" variant="primary" onclick={() => { actions().decide(r.id, true); }}>Approve</Button>
              <Button size="sm" variant="ghost" onclick={() => { actions().decide(r.id, false); }}>Deny</Button>
            </li>
          {/each}
        </Rows>
      {/if}
    </Card>
  {/if}

  <Card title="My services" count={mine.length}>
    {#if mine.length === 0}
      <Empty text="No services are shared on this server yet." />
    {:else}
      <Rows>
        {#each mine as m (m.serviceId)}
          {@const svc = serviceOf(m.serviceId)}
          {#if svc}
            <li>
              <Icon name={svc.icon} size={24} label="" />
              <span class="grow"><strong>{svc.app}</strong> <span class="dim">{svc.url}</span></span>
              {#if m.access === 'granted'}
                <Badge tone="success">Ready</Badge>
                <Button size="sm" variant="ghost" ariaExpanded={howTo === m.serviceId} onclick={() => (howTo = howTo === m.serviceId ? null : m.serviceId)}>How to watch</Button>
              {:else if m.access === 'pending'}
                <Badge tone="warning">Waiting for approval</Badge>
              {:else}
                <Button size="sm" onclick={() => { if (me) actions().requestAccess(me.id, m.serviceId, ''); }}>Request access</Button>
              {/if}
              {#if howTo === m.serviceId}
                <ol class="howto">
                  {#each m.howTo as step, i (i)}<li>{step}</li>{/each}
                </ol>
              {/if}
            </li>
          {/if}
        {/each}
      </Rows>
    {/if}
  </Card>

  {#if data.mediaTypes.length > 0}
  <Card title="Ask for a new kind of media">
    {#if sent}
      <p class="ok" role="status">✓ Request sent. You'll get a notification when it's decided.</p>
      <Button size="sm" variant="ghost" onclick={() => (sent = false)}>Ask for another</Button>
    {:else}
      <form onsubmit={requestType}>
        <label>
          Media type
          <select bind:value={mediaType}>
            <option value="" disabled>Choose…</option>
            {#each data.mediaTypes as t (t)}<option value={t}>{t}</option>{/each}
          </select>
        </label>
        <label>
          Why (optional)
          <input bind:value={note} />
        </label>
        <Button type="submit" variant="primary" disabled={!mediaType}>Send request</Button>
      </form>
    {/if}
  </Card>
  {/if}

  <Card title="My requests" count={myRequests.length}>
    {#if myRequests.length === 0}
      <Empty text="You haven't asked for anything yet." />
    {:else}
      <Rows>
        {#each myRequests as r (r.id)}
          <li>
            <span class="grow">{describe(r)} <span class="dim">{r.at}</span></span>
            <Badge tone={r.status === 'approved' ? 'success' : r.status === 'denied' ? 'error' : 'warning'}>
              {r.status === 'pending' ? 'Waiting' : r.status === 'approved' ? 'Approved' : 'Declined'}
            </Badge>
          </li>
        {/each}
      </Rows>
    {/if}
  </Card>
</Stack>

<style>
  .block {
    display: block;
  }
  .howto {
    flex-basis: 100%;
    margin: 0;
    padding-left: var(--space-6);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-3);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  select,
  input {
    min-width: 12rem;
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }
  .ok {
    color: var(--color-success);
  }
</style>
