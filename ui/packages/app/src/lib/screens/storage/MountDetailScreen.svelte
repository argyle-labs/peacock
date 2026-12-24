<script lang="ts">
  import { Badge, Button, Card, RankedList, Timeline, type TimelineItem } from '@peacock/ui-kit';
  import type { Uuid } from '$lib/proposed/plan';
  import type { MountDetail, MountEvent, MountSource, SourceProbe } from '$lib/proposed/storage';
  import { useActionFlow } from '$lib/stores/actionFlow.svelte';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import { relTime } from '$lib/utils/format';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import Facts from '../shared/Facts.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { contextKind, mountEvent, mountHealth, sourceState } from './labels';

  let {
    view,
    probes,
    onRank,
    onProbe,
  }: {
    view: MountDetail;
    probes: Record<Uuid, SourceProbe>;
    onRank: (order: Uuid[]) => void;
    onProbe: (source: MountSource) => void;
  } = $props();

  type EventItem = MountEvent & TimelineItem;

  const flow = useActionFlow();

  function sourceName(source: MountSource): string {
    return nameOf(source.server);
  }

  function reorder(ids: Uuid[]) {
    order = ids;
  }
  let order = $derived(view.sources.map(source => source.id));

  const ranked = $derived(
    order
      .map(id => view.sources.find(source => source.id === id))
      .filter((source): source is MountSource => source !== undefined),
  );
  const reordered = $derived(order.join() !== view.sources.map(source => source.id).join());
  const attention = $derived(
    view.remediation
      ? [{ ...view.remediation, target: { kind: 'mount' as const, id: view.id } }]
      : [],
  );
  const events = $derived(
    view.events.map(event => ({
      ...event,
      when: relTime(event.at).text,
      label: mountEvent[event.kind].label,
      tone: mountEvent[event.kind].tone,
    })),
  );
</script>

<ScreenHead
  title={[{ ref: view.share }, { text: ' on ' }, { ref: view.host }]}
  subtitle={[
    { addr: view.target },
    { text: ` · share ` },
    { ref: view.share },
    { text: ` · ${view.protocol.label}` },
  ]}
  health={view.overall}
  headline={view.headline}
  attention={attention.length}
>
  {#snippet actions()}
    <Badge tone={mountHealth[view.health].tone}>{mountHealth[view.health].label}</Badge>
    <Actions actions={view.actions} />
  {/snippet}
</ScreenHead>

<AttentionList items={attention} linkTargets={false} />

<div class="sn-grid">
  <Card title="Sources">
    {#snippet trailing()}
      <Button
        size="sm"
        variant="primary"
        disabled={!reordered || !view.rank.available || flow.busy}
        ariaLabel={plain(view.rank.ariaLabel)}
        onclick={() => {
          onRank(order);
        }}
      >
        <Txt value={view.rank.label} />
      </Button>
    {/snippet}
    <p class="sn-dim"><Txt value={view.rankNote} /></p>
    <RankedList
      items={ranked}
      label={`Sources of share ${nameOf(view.share)}`}
      nameOf={sourceName}
      disabled={!view.rank.available}
      onreorder={reorder}
    >
      {#snippet row(source: MountSource)}
        <div class="source">
          <div class="line">
            <span class="sn-strong">{nameOf(source.server)}</span>
            <Badge tone={sourceState[source.state].tone}>{sourceState[source.state].label}</Badge>
            {#if source.latencyMs !== null}<span class="sn-dim">{source.latencyMs} ms</span>{/if}
          </div>
          <Addr value={`${source.address}:${source.path}`} />
          {#if source.replication}<span class="sn-dim"><Txt value={source.replication} /></span
            >{/if}
          <div class="sn-actions">
            <Button
              size="xs"
              onclick={() => {
                onProbe(source);
              }}
              ariaLabel={`Test ${nameOf(source.server)}`}
            >
              Test
            </Button>
            <Actions actions={source.actions} size="xs" />
          </div>
          {#if probes[source.id]}
            <p class="probe" role="status"><Txt value={probes[source.id]?.detail ?? []} /></p>
          {/if}
        </div>
      {/snippet}
    </RankedList>
    {#if !view.rank.available && view.rank.reason}
      <p class="sn-dim"><Txt value={view.rank.reason} /></p>
    {/if}
    {#each view.suggestions as suggestion (suggestion.id)}
      <div class="suggestion">
        <span class="sn-muted">Equivalent source: {nameOf(suggestion.server)}</span>
        <Addr value={`${suggestion.address}:${suggestion.path}`} />
        <span class="sn-dim"><Txt value={suggestion.reason} /></span>
        <Actions actions={suggestion.actions} size="xs" />
      </div>
    {/each}
    <details class="sn-details">
      <summary>Advanced</summary>
      <Facts facts={view.facts} label="Mount settings" />
    </details>
  </Card>

  <Card title="Used by">
    <ul class="sn-list">
      {#each view.contexts as context (context.id)}
        <li class="sn-row">
          <Badge tone="info">{contextKind[context.kind]}</Badge>
          <div class="sn-grow">
            <div class="sn-strong">{nameOf(context.consumer)}</div>
            <div class="sn-dim"><Txt value={context.effective} /></div>
          </div>
          <Badge tone={context.live ? 'success' : 'warning'}
            >{context.live ? 'live' : 'pending'}</Badge
          >
          <Actions actions={context.actions} size="xs" />
        </li>
      {/each}
    </ul>
  </Card>
</div>

<Card title="Timeline">
  <Timeline items={events}>
    {#snippet title(event: EventItem)}<Txt value={event.title} />{/snippet}
    {#snippet body(event: EventItem)}<Txt value={event.reason} />{/snippet}
  </Timeline>
</Card>

<style>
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
    color: var(--color-text-muted);
  }
  .suggestion {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-md);
  }
</style>
