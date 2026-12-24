<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import DraftRoute from '$lib/screens/shared/DraftRoute.svelte';
</script>

<DraftRoute draft="service" onclose={() => void goto(resolve('/services'))} />
