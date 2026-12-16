<script lang="ts">
  import Empty from '$lib/design/Empty.svelte';
  import { Badge, Button, Card, Icon } from '@peacock/ui-kit';
  import Actions from '$lib/design/Actions.svelte';
  import Field from '$lib/design/Field.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import Rows from '$lib/design/Rows.svelte';
  import Stepper from '$lib/design/Stepper.svelte';
  import { serviceHref } from '$lib/design/links';
  import { actions as act, design, systemById } from '$lib/design/source.svelte';

  const STEPS = ['Type', 'Setup', 'Review', 'Create'] as const;

  let step = $state(0);
  let typeId = $state('');
  let name = $state('');
  let hostId = $state('');
  let createdId = $state<string | null>(null);

  const data = $derived(design());
  const type = $derived(data.serviceTypes.find(t => t.id === typeId));
  const hosts = $derived(data.systems.filter(s => s.kind === 'lxc' || s.kind === 'vm'));
  const host = $derived(systemById(hostId));

  function choose(id: string) {
    typeId = id;
    name = `${id}-1`;
    step = 1;
  }

  function create() {
    createdId = act().createService(typeId, name, hostId);
    step = 3;
  }
</script>

<svelte:head><title>New service · orca</title></svelte:head>

<PageHeader title="New service" />
{#if data.serviceTypes.length === 0}
  <Empty text="orca has no service types or create endpoint yet." />
{:else}
  <Card>
    <Stepper steps={STEPS} current={step} />
    {#if step === 0}
      <div class="types">
        {#each data.serviceTypes as t (t.id)}
          <button
            type="button"
            class="type"
            onclick={() => {
              choose(t.id);
            }}
          >
            <Icon name={t.icon} size={32} label="" />
            <span><strong>{t.name}</strong><small>{t.role}</small></span>
          </button>
        {/each}
      </div>
    {:else if step === 1 && type}
      <Field label="Name"><input bind:value={name} required /></Field>
      <Field label="Runs on">
        <select bind:value={hostId}>
          <option value="" disabled>Choose a guest…</option>
          {#each hosts as h (h.id)}<option value={h.id}>{h.name} · {h.os}</option>{/each}
        </select>
      </Field>
      <h3>Storage</h3>
      <Rows>
        {#each type.mounts as m, i (m)}
          <li>
            <span class="grow">{m}</span><Badge tone={i === 0 ? 'success' : 'accent'}
              >{i === 0 ? 'Healthy' : 'Planned'}</Badge
            >
          </li>
        {/each}
      </Rows>
      <Actions>
        <Button variant="ghost" onclick={() => (step = 0)}>Back</Button>
        <Button variant="primary" disabled={!name || !hostId} onclick={() => (step = 2)}
          >Review</Button
        >
      </Actions>
    {:else if step === 2 && type}
      <dl class="review">
        <dt>Service</dt>
        <dd>{type.name} · {type.role}</dd>
        <dt>Name</dt>
        <dd>{name}</dd>
        <dt>Runs on</dt>
        <dd>{host?.name}</dd>
        {#each type.chain as c (c)}<dt>Storage</dt>
          <dd>{c}</dd>{/each}
        {#each type.links as l (l)}<dt>Link</dt>
          <dd>{l}</dd>{/each}
      </dl>
      <Actions>
        <Button variant="ghost" onclick={() => (step = 1)}>Back</Button>
        <Button variant="primary" onclick={create}>Create</Button>
      </Actions>
    {:else if createdId}
      <p class="ok" role="status">✓ {name} is running on {host?.name}.</p>
      <Actions><a class="open" href={serviceHref(createdId)}>Open {name}</a></Actions>
    {/if}
  </Card>
{/if}

<style>
  .types {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
    gap: var(--space-3);
  }
  .type {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .type:hover {
    border-color: var(--color-accent);
  }
  small {
    display: block;
    color: var(--color-text-dim);
  }
  h3 {
    margin: var(--space-4) 0 var(--space-2);
    font-size: var(--text-base);
  }
  .review {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  dt {
    color: var(--color-text-dim);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .ok {
    color: var(--color-success);
  }
  .open {
    color: var(--color-accent);
    font-weight: var(--weight-semibold);
  }
</style>
