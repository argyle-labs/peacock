<script lang="ts">
  import { Card } from '@peacock/ui-kit';
  import type { Block } from '$lib/proposed/page';
  import Actions from '../shared/Actions.svelte';
  import Facts from '../shared/Facts.svelte';
  import StatusBadge from '../shared/StatusBadge.svelte';
  import Txt from '../shared/Txt.svelte';
  import RowList from './RowList.svelte';
  import type { ChartUnit, SeriesPoint } from '$lib/proposed/page';
  import { plain } from '$lib/stores/privacy.svelte';

  let { blocks }: { blocks: Block[] } = $props();

  function share(value: number, total: number): number {
    return total > 0 ? Math.min(100, (value / total) * 100) : 0;
  }

  function points(line: SeriesPoint[], max: number | null): string {
    if (!line.length) return '';
    const first = line[0]?.at ?? 0;
    const span = Math.max(1, (line[line.length - 1]?.at ?? first) - first);
    const top = max ?? Math.max(1, ...line.map(p => p.value));
    return line
      .map(p => `${String(((p.at - first) / span) * 100)},${String(24 - (p.value / top) * 24)}`)
      .join(' ');
  }

  function latest(line: SeriesPoint[], unit: ChartUnit): string {
    const last = line[line.length - 1];
    if (!last) return '';
    return unit === 'percent' ? `${String(Math.round(last.value))}%` : String(last.value);
  }
</script>

{#each blocks as block (block.id)}
  <section class="block" aria-labelledby={`block-${block.id}`}>
    <Card>
      <div class="top">
        <h2 id={`block-${block.id}`}>{block.title}</h2>
        {#if 'actions' in block}<Actions actions={block.actions} size="xs" />{/if}
      </div>
      {#if block.kind === 'rows'}
        {#if block.rows.length}
          <RowList rows={block.rows} label={block.title} />
        {:else}
          <p class="sn-muted"><Txt value={block.empty} /></p>
        {/if}
      {:else if block.kind === 'facts'}
        <Facts facts={block.facts} label={block.title} />
      {:else if block.kind === 'capabilities'}
        <ul class="sn-list" aria-label={block.title}>
          {#each block.capabilities as capability (capability.id)}
            <li class="sn-row">
              <div class="sn-grow">
                <div class="sn-strong">{capability.label}</div>
                <div class="sn-dim"><Txt value={capability.detail} /></div>
              </div>
              <StatusBadge status={capability.status} />
            </li>
          {/each}
        </ul>
      {:else if block.kind === 'breakdown'}
        <ul class="sn-list" aria-label={block.title}>
          {#each block.slices as part (part.id)}
            <li class="sn-row chart-row">
              <div class="sn-grow">
                <div class="sn-strong"><Txt value={part.label} /></div>
                <div
                  class="bar"
                  role="img"
                  aria-label={`${plain(part.label)}: ${String(part.value)} of ${String(block.total)}`}
                >
                  <span
                    class={`fill tone-${part.tone}`}
                    style:width={`${String(share(part.value, block.total))}%`}
                  ></span>
                </div>
              </div>
              <span class="sn-dim">{part.value}</span>
            </li>
          {/each}
        </ul>
      {:else if block.kind === 'series'}
        <ul class="sn-list" aria-label={block.title}>
          {#each block.series as line (line.id)}
            <li class="sn-row chart-row">
              <div class="sn-grow">
                <div class="sn-strong"><Txt value={line.label} /></div>
                <svg
                  class="spark"
                  viewBox="0 0 100 24"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polyline points={points(line.points, block.max)} />
                </svg>
              </div>
              <span class="sn-dim">{latest(line.points, block.unit)}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <ol class="sn-list" aria-label={block.title}>
          {#each block.stages as stage (stage.id)}
            <li class="sn-row">
              <div class="sn-grow">
                <div class="sn-strong"><Txt value={stage.title} /></div>
                <div class="sn-dim"><Txt value={stage.detail} /></div>
              </div>
              <StatusBadge status={stage.status} />
            </li>
          {/each}
        </ol>
      {/if}
    </Card>
  </section>
{/each}

<style>
  .block {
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
  .bar {
    height: var(--space-2);
    margin-top: var(--space-1);
    border-radius: var(--radius-sm);
    background: var(--color-surface-2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--color-accent);
  }
  .tone-success {
    background: var(--color-success);
  }
  .tone-warning {
    background: var(--color-warning);
  }
  .tone-error {
    background: var(--color-error);
  }
  .tone-neutral {
    background: var(--color-text-muted);
  }
  .spark {
    width: 100%;
    height: 24px;
    margin-top: var(--space-1);
  }
  .spark polyline {
    fill: none;
    stroke: var(--color-accent);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }
</style>
