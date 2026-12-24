<script lang="ts">
  import type { Snippet } from 'svelte';
  import AdminArea from '$lib/screens/shared/AdminArea.svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();
</script>

<div class="sn-screen">
  <AdminArea>{@render children()}</AdminArea>
</div>
