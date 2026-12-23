<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import ControlScreen from '$lib/screens/control/ControlScreen.svelte';
  import { searchVerbs } from '$lib/control/catalog';
  import { CatalogState } from '$lib/control/catalogState.svelte';
  import {
    contextVerbs,
    ENTITY_KINDS,
    isEntityKind,
    kindOf,
    type EntityKind,
    type EntityLookup,
  } from '$lib/control/entities';
  import { groupItems, withQuery, type VerbItem } from '$lib/control/view';

  const control = new CatalogState();
  let query = $state('');
  let entity = $state<EntityLookup | null>(null);

  const kind = $derived<EntityKind | null>(
    isEntityKind(page.params.kind ?? '') ? (page.params.kind as EntityKind) : null,
  );
  const id = $derived(page.params.id ?? '');
  const label = $derived(entity?.label ?? id);

  onMount(() => {
    control.load();
  });

  $effect(() => {
    const lookup = kind ? ENTITY_KINDS[kind].lookup : undefined;
    entity = null;
    if (!lookup) return;
    void lookup(id)
      .then(found => {
        entity = found;
      })
      .catch(() => undefined);
  });

  function onQuery(q: string) {
    query = q;
  }

  const items = $derived.by((): VerbItem[] => {
    if (!kind) return [];
    const matching = new Set(searchVerbs(control.runnable, query));
    return contextVerbs(control.runnable, kind)
      .filter(({ verb }) => matching.has(verb))
      .map(({ verb, subject }) => {
        const params: Record<string, string> = { _on: label };
        if (subject) params[subject.name] = id;
        else if (entity?.peer) params['_peer'] = entity.peer;
        return { verb, href: withQuery(resolve('/control/[verb]', { verb: verb.name }), params) };
      });
  });
</script>

<svelte:head><title>{label} · control · orca</title></svelte:head>

<ControlScreen
  view={{
    title: 'Everything you can do here',
    subtitle: kind ? `${ENTITY_KINDS[kind].label} · ${label}` : null,
    query,
    count: items.length,
    groups: groupItems(items, items.find(i => kindOf(i.verb.noun) === kind)?.verb.group ?? null),
    loading: control.catalog === null,
    error: kind
      ? control.error
      : `Control pages cover ${Object.values(ENTITY_KINDS)
          .map(k => k.label.toLowerCase())
          .join(', ')}.`,
  }}
  {onQuery}
/>
