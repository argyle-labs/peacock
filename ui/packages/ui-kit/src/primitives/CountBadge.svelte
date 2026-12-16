<script lang="ts">
  interface Props {
    count: number;
    label?: string;
    tone?: 'neutral' | 'accent';
  }
  let { count, label, tone = 'neutral' }: Props = $props();
</script>

<span class="count count--{tone}" aria-label={label ? `${String(count)} ${label}` : undefined}>
  {count}
</span>

<style>
  .count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    padding: 1px 7px;
    border-radius: var(--radius-pill);
    font-size: 11px;
    font-weight: var(--weight-heavy);
  }
  .count--neutral {
    background: var(--color-count-bg);
    color: var(--color-heading);
  }
  .count--accent {
    background: var(--color-accent);
    color: var(--color-on-accent);
  }
</style>
