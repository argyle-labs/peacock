<script lang="ts">
  import type { Usage } from './types';

  let { usage }: { usage: Usage } = $props();
  const bars = $derived([
    { key: 'CPU', pct: usage.cpu },
    { key: 'Mem', pct: usage.mem },
    { key: 'Disk', pct: usage.disk },
  ]);
</script>

<span class="bars" aria-label={`CPU ${String(usage.cpu)}%, memory ${String(usage.mem)}%, disk ${String(usage.disk)}%`}>
  {#each bars as bar (bar.key)}
    <span class="bar" title={`${bar.key} ${String(bar.pct)}%`}>
      <span
        class="fill"
        class:warn={bar.pct >= 75}
        class:crit={bar.pct >= 90}
        style:width={`${String(bar.pct)}%`}
      ></span>
    </span>
  {/each}
</span>

<style>
  .bars {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    width: 44px;
    flex: none;
  }
  .bar {
    display: block;
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--color-track);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--color-success);
    transition: width var(--transition-base);
  }
  .fill.warn {
    background: var(--color-warning);
  }
  .fill.crit {
    background: var(--color-error);
  }
</style>
