<script lang="ts">
  import { page } from '$app/state';
  import SeamRoute from '$lib/screens/seam/SeamRoute.svelte';

  const name = $derived(page.params.id ?? "");
</script>

<SeamRoute verb="plugin.view" args={() => ({ name })} />
