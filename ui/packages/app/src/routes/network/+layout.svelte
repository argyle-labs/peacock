<script lang="ts">
  import type { Snippet } from 'svelte';
  import AreaTabs from '$lib/screens/shared/AreaTabs.svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();
</script>

<div class="sn-screen">
  <AreaTabs area="network" />
  {@render children()}
</div>
