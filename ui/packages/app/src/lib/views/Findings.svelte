<script lang="ts">
  import { Notice, type Tone } from '@peacock/ui-kit';
  import type { DiagnosticSeverity, Finding } from '$lib/client/types.gen';
  import Remedies from './Remedies.svelte';

  let { findings }: { findings: Finding[] } = $props();

  const tones: Record<DiagnosticSeverity, Tone> = {
    ok: 'success',
    info: 'info',
    warn: 'warning',
    crit: 'error',
  };
</script>

{#each findings as finding, i (i)}
  <Notice tone={tones[finding.severity]} title={finding.cause} description={finding.detail}>
    {#snippet actions()}<Remedies remedies={finding.remediation ?? []} />{/snippet}
  </Notice>
{/each}
