<script lang="ts">
  import { Badge, Button, Card, HealthBadge } from '@peacock/ui-kit';
  import type { DnsListItem, DnsView, Resolution } from '$lib/proposed/network';
  import type { AllowedAction } from '$lib/proposed/plan';
  import { entityHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import RemediationItem from '../shared/RemediationItem.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { answerState } from './labels';

  let {
    view,
    resolution,
    resolveError,
    resolving,
    onResolve,
  }: {
    view: DnsView;
    resolution: Resolution | null;
    resolveError: string | null;
    resolving: boolean;
    onResolve: (name: string) => void;
  } = $props();

  let name = $state('');

  function resolve(e: SubmitEvent) {
    e.preventDefault();
    onResolve(name);
  }
</script>

{#snippet itemList(title: string, items: DnsListItem[], actions: AllowedAction[])}
  <Card {title}>
    {#snippet trailing()}<Actions {actions} size="xs" />{/snippet}
    <ul class="sn-list">
      {#each items as item (item.id)}
        <li class="sn-row">
          <span class="sn-grow"><Txt value={item.name} /></span>
          <span class="sn-dim"><Txt value={item.summary} /></span>
          <Badge tone={item.enabled ? 'success' : 'neutral'}>{item.enabled ? 'on' : 'off'}</Badge>
          <Actions actions={item.actions} size="xs" />
        </li>
      {/each}
    </ul>
  </Card>
{/snippet}

<ScreenHead
  title={[{ text: 'DNS' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>
<AttentionList items={view.attention} />

<Card title="Check a name">
  <form class="sn-form" onsubmit={resolve} aria-label="Check a name">
    <label class="sn-field grow">
      Name
      <input bind:value={name} spellcheck="false" autocomplete="off" required />
    </label>
    <Button type="submit" variant="primary" disabled={resolving || name.trim() === ''}>Check</Button
    >
  </form>
  {#if resolveError}<p class="sn-error" role="alert">{resolveError}</p>{/if}
  {#if resolution}
    <ul class="sn-list" aria-label="Answers">
      {#each resolution.answers as answer (answer.id)}
        <li class="sn-row">
          <span class="sn-strong ctx">{answer.contextLabel}</span>
          <span class="sn-dim"><Txt value={answer.resolver} /></span>
          <div class="sn-grow">
            {#each answer.values as value (value)}<Addr {value} />{/each}
            {#if answer.note}<div class="sn-dim"><Txt value={answer.note} /></div>{/if}
          </div>
          <Badge tone={answerState[answer.state].tone}>{answerState[answer.state].label}</Badge>
        </li>
      {/each}
    </ul>
    {#if resolution.remediation}<RemediationItem remediation={resolution.remediation} />{/if}
    {#if resolution.owner}
      <a class="sn-link" href={entityHref(resolution.owner.id)}
        >Open the routes of {nameOf(resolution.owner)}</a
      >
    {/if}
  {/if}
</Card>

<Card title="Records">
  {#snippet trailing()}<Actions actions={view.actions} size="xs" />{/snippet}
  <div class="sn-scroll">
    <table class="sn-table">
      <thead>
        <tr>
          <th scope="col">Name</th><th scope="col">Type</th><th scope="col">Value</th><th
            scope="col">Provider</th
          ><th scope="col">Owner</th><th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each view.records as r (r.id)}
          <tr>
            <th scope="row"><Addr value={r.name} /></th>
            <td>{r.type}</td>
            <td>
              <Addr value={r.value} />
              {#if r.drift}<div>
                  <Badge tone="warning">drift</Badge>
                  <span class="sn-dim"><Txt value={r.drift} /></span>
                </div>{/if}
            </td>
            <td>{nameOf(r.provider)} <span class="sn-dim">{r.contextLabel}</span></td>
            <td>
              {#if r.owner}
                <a class="sn-link" href={entityHref(r.owner.id)}>{nameOf(r.owner)}</a>
              {:else}
                <span class="sn-dim">none</span>
              {/if}
            </td>
            <td><Actions actions={r.actions} size="xs" /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="sn-dim"><Txt value={view.recordNote} /></p>
</Card>

<details class="sn-details">
  <summary>Providers, blocklists and upstreams</summary>
  <div class="sn-grid advanced">
    <Card title="Providers">
      <ul class="sn-list">
        {#each view.providers as provider (provider.id)}
          <li class="sn-row">
            <span class="sn-strong">{nameOf(provider.provider)}</span>
            <Badge>{provider.role}</Badge>
            <span class="sn-grow sn-dim"><Txt value={provider.detail} /></span>
            <HealthBadge health={provider.health} />
            <Actions actions={provider.actions} size="xs" />
          </li>
        {/each}
      </ul>
    </Card>
    {@render itemList('Blocklists', view.blocklists, view.blocklistActions)}
    {@render itemList('Upstreams', view.upstreams, view.upstreamActions)}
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
