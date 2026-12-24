<script lang="ts">
  import Badge from './Badge.svelte';
  import type { HealthLevel, Tone } from '../types';

  let { health, label }: { health: HealthLevel; label?: string | undefined } = $props();

  const tones: Record<HealthLevel, Tone> = {
    ok: 'success',
    warn: 'warning',
    critical: 'error',
    unknown: 'neutral',
  };
  const labels: Record<HealthLevel, string> = {
    ok: 'healthy',
    warn: 'needs attention',
    critical: 'failing',
    unknown: 'unknown',
  };
</script>

<Badge tone={tones[health]}>{label ?? labels[health]}</Badge>
