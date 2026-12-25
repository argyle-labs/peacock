<script lang="ts">
  import { page } from '$app/state';
  import SeamRoute from '$lib/screens/seam/SeamRoute.svelte';

  const systemId = $derived(page.url.searchParams.get('system'));
</script>

<SeamRoute verb="workload.overview" args={() => ({ scopeId: systemId })} />
