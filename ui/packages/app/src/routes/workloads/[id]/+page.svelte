<script lang="ts">
  import { page } from '$app/state';
  import SeamRoute from '$lib/screens/seam/SeamRoute.svelte';

  const workloadId = $derived(page.params.id ?? '');
</script>

<SeamRoute verb="workload.view" args={() => ({ workloadId })} />
