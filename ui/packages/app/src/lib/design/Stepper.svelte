<script lang="ts">
  let { steps, current }: { steps: readonly string[]; current: number } = $props();
</script>

<div class="stepper">
  <p class="caption">Step {Math.min(current + 1, steps.length)} of {steps.length} · {steps[current] ?? ''}</p>
  <ol>
    {#each steps as step, i (step)}
      <li class:done={i < current} class:on={i === current} aria-current={i === current ? 'step' : undefined}>
        <span class="bar"></span>{step}
      </li>
    {/each}
  </ol>
</div>

<style>
  .stepper {
    margin-bottom: var(--space-4);
  }
  .caption {
    margin: 0 0 var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-text-dim);
  }
  ol {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-xs);
    color: var(--color-text-faint);
  }
  .bar {
    display: block;
    height: 4px;
    margin-bottom: var(--space-1);
    border-radius: var(--radius-pill);
    background: var(--color-border);
  }
  .done,
  .on {
    color: var(--color-text);
  }
  .done .bar,
  .on .bar {
    background: var(--color-accent);
  }
</style>
