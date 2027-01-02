<script lang="ts">
  import { page } from '$app/state';
  import { viewOf, type ViewsDocument } from '$lib/views/document';
  import ItemScreen from '$lib/views/ItemScreen.svelte';
  import NotFound from '$lib/views/NotFound.svelte';
  import ViewsGate from '$lib/views/ViewsGate.svelte';

  const resource = $derived(page.params.resource ?? '');
  const id = $derived(page.params.id ?? '');
</script>

<ViewsGate>
  {#snippet children(document: ViewsDocument)}
    {@const view = viewOf(document, resource)}
    {#key `${resource}/${id}`}
      {#if view && !view.singleton}
        <ItemScreen {document} {view} {id} />
      {:else}
        <NotFound />
      {/if}
    {/key}
  {/snippet}
</ViewsGate>
