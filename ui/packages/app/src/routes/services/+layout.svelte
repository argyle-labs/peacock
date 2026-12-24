<script lang="ts">
  import type { Snippet } from 'svelte';
  import '$lib/screens/shared/screen.css';

  let { children }: { children: Snippet } = $props();
</script>

<div class="sn-screen">
  {@render children()}
</div>
