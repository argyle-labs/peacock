<script lang="ts">
  import { Badge } from '@peacock/ui-kit';
  import type { Status } from '$lib/proposed/plan';

  let { status }: { status: Status } = $props();
</script>

<Badge tone={status.tone}>{status.label}</Badge>
