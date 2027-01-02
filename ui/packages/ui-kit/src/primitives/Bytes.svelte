<script lang="ts">
  let { value }: { value: number } = $props();

  const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'];

  const text = $derived.by(() => {
    const thousands = Math.floor(Math.log10(Math.max(Math.abs(value), 1)) / 3);
    const size = Math.min(thousands, UNITS.length - 1);
    return new Intl.NumberFormat(undefined, {
      style: 'unit',
      unit: UNITS[size],
      maximumFractionDigits: 1,
    }).format(value / 1000 ** size);
  });
</script>

<span>{text}</span>

<style>
  span {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
