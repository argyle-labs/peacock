<script lang="ts">
  import { page } from '$app/state';
  import { viewOf, type ViewsDocument } from '$lib/views/document';
  import ItemScreen from '$lib/views/ItemScreen.svelte';
  import ListScreen from '$lib/views/ListScreen.svelte';
  import NotFound from '$lib/views/NotFound.svelte';
  import ViewsGate from '$lib/views/ViewsGate.svelte';

  const resource = $derived(page.params.resource ?? '');
</script>

<ViewsGate>
  {#snippet children(document: ViewsDocument)}
    {@const view = viewOf(document, resource)}
    {#key resource}
      {#if !view}
        <NotFound />
      {:else if view.singleton}
        <ItemScreen {document} {view} />
      {:else}
        <ListScreen {document} {view} />
      {/if}
    {/key}
  {/snippet}
</ViewsGate>
