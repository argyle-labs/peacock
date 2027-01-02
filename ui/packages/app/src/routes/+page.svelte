<script lang="ts">
  import { EmptyState } from '@peacock/ui-kit';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { viewsDocument } from '$lib/views/store.svelte';
  import ViewsGate from '$lib/views/ViewsGate.svelte';

  const first = $derived(viewsDocument()?.nav.flatMap(group => group.resources)[0]);

  $effect(() => {
    if (first) void goto(resolve('/[resource]', { resource: first }), { replaceState: true });
  });
</script>

<svelte:head><title>orca</title></svelte:head>

<ViewsGate>
  {#if !first}
    <EmptyState
      title="Nothing to show"
      description="Your account has no access to any page yet. Ask an admin for a role."
    />
  {/if}
</ViewsGate>
