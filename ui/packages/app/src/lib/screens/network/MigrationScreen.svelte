<script lang="ts">
  import { Badge, Card } from '@peacock/ui-kit';
  import type { MigrationView } from '$lib/proposed/network';
  import Actions from '../shared/Actions.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { itemStatus, stageTone } from './labels';

  let { view }: { view: MigrationView } = $props();
</script>

<ScreenHead
  title={view.title}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
/>

<ol class="stages" aria-label="Migration stages">
  {#each view.stages as stage (stage.id)}
    <li aria-current={stage.state === 'current' ? 'step' : undefined}>
      <Badge tone={stageTone[stage.state]}>{stage.title}</Badge>
      <span class="sn-dim"><Txt value={stage.detail} /></span>
    </li>
  {/each}
</ol>

<AttentionList items={view.attention} linkTargets={false} />

<Card title="Items">
  {#snippet trailing()}<span class="sn-dim"><Txt value={view.counts} /></span>{/snippet}
  <ul class="sn-list">
    {#each view.items as item (item.id)}
      <li class="sn-row">
        <Badge>{item.kindLabel}</Badge>
        <div class="sn-grow">
          <div class="sn-strong"><Txt value={item.name} /></div>
          <div class="sn-dim">
            <Txt value={item.source} /> →
            {#if item.target}<Txt value={item.target} />{:else}<Txt
                value={[{ ref: view.from }]}
              />{/if}
          </div>
          {#if item.note}<div class="sn-muted"><Txt value={item.note} /></div>{/if}
        </div>
        <Badge tone={itemStatus[item.status].tone}>{itemStatus[item.status].label}</Badge>
      </li>
    {/each}
  </ul>
  <Actions actions={view.actions} />
  <p class="sn-dim"><Txt value={view.rollback} /></p>
</Card>

<style>
  .stages {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .stages li {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: 220px;
  }
</style>
