<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import ControlScreen from '$lib/screens/control/ControlScreen.svelte';
  import { searchVerbs } from '$lib/control/catalog';
  import { CatalogState } from '$lib/control/catalogState.svelte';
  import { groupItems, type VerbItem } from '$lib/control/view';

  const control = new CatalogState();
  let query = $state('');

  onMount(() => {
    control.load();
  });

  const matches = $derived(searchVerbs(control.runnable, query));
  const items = $derived<VerbItem[]>(
    matches.map(verb => ({ verb, href: resolve('/control/[verb]', { verb: verb.name }) })),
  );

  function onQuery(q: string) {
    query = q;
  }
</script>

<svelte:head><title>control · orca</title></svelte:head>

<ControlScreen
  view={{
    title: 'Control',
    subtitle: control.catalog ? `Every verb in orca ${control.catalog.version} you can run` : null,
    query,
    count: matches.length,
    groups: groupItems(items),
    loading: control.catalog === null,
    error: control.error,
  }}
  {onQuery}
/>
