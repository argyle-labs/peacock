<script lang="ts">
  import { Badge, Card, HealthBadge, Timeline, type TimelineItem } from '@peacock/ui-kit';
  import type { ServiceEvent, ServiceView } from '$lib/proposed/service';
  import { hrefOf } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import { relTime } from '$lib/utils/format';
  import Actions from '../shared/Actions.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import Facts from '../shared/Facts.svelte';
  import RemediationItem from '../shared/RemediationItem.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  type HistoryItem = ServiceEvent & TimelineItem;

  let { view }: { view: ServiceView } = $props();

  const history = $derived(
    view.history.map(event => ({
      ...event,
      when: relTime(event.at).text,
      label: nameOf(event.actor),
      tone: 'neutral' as const,
    })),
  );
  const fleetView: Record<string, string> = {
    router: 'Open in Network',
    entity: 'Open in Network',
    mounts: 'Open in Storage',
  };
</script>

<ScreenHead
  title={[{ ref: view.service }]}
  subtitle={[{ text: `${view.app.label} on ` }, { ref: view.host }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>
<AttentionList items={view.attention} linkTargets={false} />

<div class="sn-grid">
  {#each view.sections as section (section.id)}
    <section class="section" aria-labelledby={`section-${section.id}`}>
      <Card>
        <div class="top">
          <h2 id={`section-${section.id}`}>{section.title}</h2>
          <HealthBadge health={section.health} />
        </div>
        <ul class="providers" aria-label={`Providers of ${section.title}`}>
          {#each section.providers as provider (provider.id)}<li>
              <Badge>{nameOf(provider)}</Badge>
            </li>{/each}
        </ul>
        {#if section.remediation}<RemediationItem remediation={section.remediation} />{/if}
        <Facts facts={section.facts} label={section.title} />
        {#each section.collections as collection (collection.id)}
          <div class="collection">
            <div class="top">
              <h3>{collection.title}</h3>
              <Actions actions={collection.actions} size="xs" />
            </div>
            <ul class="sn-list" aria-label={collection.title}>
              {#each collection.items as item (item.id)}
                <li class="sn-row">
                  <div class="sn-grow">
                    <div class="sn-strong"><Txt value={item.name} /></div>
                    <div class="sn-dim"><Txt value={item.summary} /></div>
                  </div>
                  {#if item.health}<HealthBadge health={item.health} />{/if}
                  <Actions actions={item.actions} size="xs" />
                </li>
              {/each}
            </ul>
          </div>
        {/each}
        <Actions actions={section.actions} />
        {#if section.link}
          <a class="sn-link" href={hrefOf(section.link)}>{fleetView[section.link.kind] ?? 'Open'}</a
          >
        {/if}
      </Card>
    </section>
  {/each}
</div>

<Card title="History">
  <Timeline items={history}>
    {#snippet title(event: HistoryItem)}<Txt value={event.title} />{/snippet}
    {#snippet body(event: HistoryItem)}Audit record {event.auditId}{/snippet}
  </Timeline>
</Card>

<style>
  .section {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  h2 {
    margin: 0;
    font-size: var(--text-base);
  }
  h3 {
    margin: 0;
    font-size: var(--text-sm);
  }
  .providers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .collection {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
</style>
