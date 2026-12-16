<script lang="ts">
  import { Badge } from '@peacock/ui-kit';
  import { STATUS_TONE } from './tone';
  import type { Status } from './types';

  let { status }: { status: Status } = $props();
</script>

<Badge tone={STATUS_TONE[status]}>{status}</Badge>
