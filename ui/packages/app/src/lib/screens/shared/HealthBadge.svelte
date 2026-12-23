<script lang="ts">
  import { Badge, type Tone } from '@peacock/ui-kit';
  import type { Health } from '$lib/proposed/plan';

  let { health, label }: { health: Health; label?: string } = $props();

  const tones: Record<Health, Tone> = {
    ok: 'success',
    warn: 'warning',
    critical: 'error',
    unknown: 'neutral',
  };
  const labels: Record<Health, string> = {
    ok: 'healthy',
    warn: 'attention',
    critical: 'failing',
    unknown: 'unknown',
  };
</script>

<Badge tone={tones[health]}>{label ?? labels[health]}</Badge>
