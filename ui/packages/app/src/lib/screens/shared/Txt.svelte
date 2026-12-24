<script lang="ts">
  import type { Text } from '$lib/proposed/plan';
  import { plain } from '$lib/stores/privacy.svelte';

  let { value }: { value: Text } = $props();
</script>

{plain(value)}
