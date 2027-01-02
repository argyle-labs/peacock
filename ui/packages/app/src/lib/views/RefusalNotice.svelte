<script lang="ts">
  import { Notice } from '@peacock/ui-kit';
  import Remedies from './Remedies.svelte';
  import type { VerbAccess } from './document';
  import type { Refusal } from './write';

  let { refusal, access }: { refusal: Refusal; access: VerbAccess } = $props();

  const proof = $derived(
    [access.stepUp && 'a fresh step-up', access.secondFactor && 'a verified second factor']
      .filter(Boolean)
      .join(' and '),
  );
  const why = $derived(
    refusal.detail ?? (refusal.status === 403 && proof ? `This needs ${proof}.` : undefined),
  );
</script>

<div role="alert">
  <Notice tone="error" title={refusal.message} description={why}>
    {#snippet actions()}<Remedies remedies={refusal.remediation} />{/snippet}
  </Notice>
</div>
