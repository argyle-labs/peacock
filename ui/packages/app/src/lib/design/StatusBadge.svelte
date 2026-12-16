<script lang="ts">
  import { Badge, Tooltip } from '@peacock/ui-kit';
  import { STATUS_TONE } from './tone';
  import type { Status } from './types';

  let { status }: { status: Status } = $props();
</script>

{#if status === 'Unknown'}
  <Tooltip text="orca has not reported its health">
    <Badge tone={STATUS_TONE[status]}>{status}</Badge>
  </Tooltip>
{:else}
  <Badge tone={STATUS_TONE[status]}>{status}</Badge>
{/if}
