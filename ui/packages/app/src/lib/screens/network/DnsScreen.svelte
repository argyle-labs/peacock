<script lang="ts">
  import { Badge, Button, type Tone } from '@peacock/ui-kit';
  import type {
    DnsContext,
    DnsRecordPlanArgs,
    DnsRecordType,
    DnsView,
    Resolution,
    ResolutionAnswer,
  } from '$lib/proposed/network';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import HealthBadge from '../shared/HealthBadge.svelte';
  import PageHead from '../shared/PageHead.svelte';

  let {
    view,
    resolution,
    resolveError,
    recordError,
    busy,
    entityHref,
    onResolve,
    onRecord,
  }: {
    view: DnsView;
    resolution: Resolution | null;
    resolveError: string | null;
    recordError: string | null;
    busy: boolean;
    entityHref: (id: string) => string;
    onResolve: (name: string) => void;
    onRecord: (record: DnsRecordPlanArgs) => void;
  } = $props();

  let name = $state('jellyfin.example.net');
  let record = $state<DnsRecordPlanArgs>({
    provider: 'cloudflare',
    name: '',
    type: 'TXT',
    value: '',
  });

  const contextLabel: Record<DnsContext, string> = {
    internal: 'Internal',
    public: 'Public',
    tailnet: 'Tailnet',
  };
  const answerState: Record<ResolutionAnswer['state'], { label: string; tone: Tone }> = {
    match: { label: 'matches the route', tone: 'success' },
    drift: { label: 'drift', tone: 'warning' },
    nxdomain: { label: 'no record', tone: 'neutral' },
  };
  const types: DnsRecordType[] = ['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'SRV'];
  const providers = $derived(view.providers.map(p => p.name));

  function resolve(e: SubmitEvent) {
    e.preventDefault();
    onResolve(name);
  }

  function submitRecord(e: SubmitEvent) {
    e.preventDefault();
    onRecord(record);
  }
</script>

<PageHead title="DNS" health={view.health} headline={view.headline} />

<Card title="Check a name">
  <form class="sn-form" onsubmit={resolve}>
    <label class="sn-field grow">
      Name
      <input bind:value={name} spellcheck="false" autocomplete="off" />
    </label>
    <Button type="submit" variant="primary" disabled={busy}>Check</Button>
  </form>
  {#if resolveError}<p class="sn-error" role="alert">{resolveError}</p>{/if}
  {#if resolution}
    <ul class="sn-list" aria-label={`Answers for ${resolution.name}`}>
      {#each resolution.answers as answer (answer.context)}
        <li class="sn-row">
          <span class="sn-strong ctx">{contextLabel[answer.context]}</span>
          <span class="sn-dim">{answer.resolver}</span>
          <div class="sn-grow">
            {#if answer.values.length}
              {#each answer.values as value (value)}<Addr {value} />{/each}
            {:else}
              <span class="sn-muted">NXDOMAIN</span>
            {/if}
            {#if answer.state === 'drift'}
              <div class="sn-dim">Route says {answer.expected.join(', ')}</div>
            {/if}
          </div>
          <Badge tone={answerState[answer.state].tone}>{answerState[answer.state].label}</Badge>
        </li>
      {/each}
    </ul>
    {#if resolution.routeEntity}
      <a class="sn-link" href={entityHref(resolution.routeEntity)}
        >Open the route for {resolution.name}</a
      >
    {/if}
  {/if}
</Card>

<Card title="Records">
  <div class="sn-scroll">
    <table class="sn-table">
      <thead>
        <tr><th>Name</th><th>Type</th><th>Value</th><th>Provider</th><th>Owner</th></tr>
      </thead>
      <tbody>
        {#each view.records as r (r.id)}
          <tr>
            <td><Addr value={r.name} /></td>
            <td>{r.type}</td>
            <td>
              <Addr value={r.value} />
              {#if r.drift}<div>
                  <Badge tone="warning">drift</Badge> <span class="sn-dim">{r.drift}</span>
                </div>{/if}
            </td>
            <td>{r.provider} <span class="sn-dim">{contextLabel[r.context]}</span></td>
            <td>
              {#if r.routeEntity}
                <a class="sn-link" href={entityHref(r.routeEntity)}>Route</a>
              {:else}
                <span class="sn-dim">Record</span>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="sn-dim">Records owned by a route change on that route. Other records change here.</p>
  <form class="sn-form" onsubmit={submitRecord} aria-label="Add or change a record">
    <label class="sn-field">
      Provider
      <select bind:value={record.provider}>
        {#each providers as provider (provider)}<option value={provider}>{provider}</option>{/each}
      </select>
    </label>
    <label class="sn-field grow">
      Record name
      <input bind:value={record.name} spellcheck="false" autocomplete="off" />
    </label>
    <label class="sn-field">
      Type
      <select bind:value={record.type}>
        {#each types as type (type)}<option value={type}>{type}</option>{/each}
      </select>
    </label>
    <label class="sn-field grow">
      Value
      <input bind:value={record.value} spellcheck="false" autocomplete="off" />
    </label>
    <Button type="submit" disabled={busy}>Preview</Button>
  </form>
  {#if recordError}<p class="sn-error" role="alert">{recordError}</p>{/if}
</Card>

<details class="sn-details">
  <summary>Providers, blocklists and upstreams</summary>
  <div class="sn-grid advanced">
    <Card title="Providers">
      <ul class="sn-list">
        {#each view.providers as provider (provider.name)}
          <li class="sn-row">
            <span class="sn-strong">{provider.name}</span>
            <Badge>{provider.role}</Badge>
            <span class="sn-grow sn-dim">{provider.detail}</span>
            <HealthBadge health={provider.health} />
          </li>
        {/each}
      </ul>
    </Card>
    <Card title="Blocklists">
      <ul class="sn-list">
        {#each view.blocklists as list (list.name)}
          <li class="sn-row">
            <span class="sn-grow">{list.name}</span>
            <span class="sn-dim">{list.rules.toLocaleString('en-US')} rules</span>
            <Badge tone={list.enabled ? 'success' : 'neutral'}>{list.enabled ? 'on' : 'off'}</Badge>
          </li>
        {/each}
      </ul>
    </Card>
    <Card title="Upstreams">
      <ul class="sn-list">
        {#each view.upstreams as upstream (upstream)}<li><Addr value={upstream} /></li>{/each}
      </ul>
    </Card>
  </div>
</details>

<style>
  .grow {
    flex: 1 1 200px;
  }
  .ctx {
    min-width: 72px;
  }
  .advanced {
    margin-top: var(--space-3);
  }
</style>
