<script lang="ts">
  import type { Scope } from '$lib/proposed/plan';
  import LinkBar from '../shared/LinkBar.svelte';

  let { scope, scopeHref }: { scope: Scope; scopeHref: (system: string | null) => string } =
    $props();

  const items = $derived([
    { label: 'Fleet', href: scopeHref(null), current: scope.system === null },
    ...scope.systems.map(system => ({
      label: system.name,
      href: scopeHref(system.id),
      current: scope.system?.id === system.id,
    })),
  ]);
</script>

<LinkBar label="Scope" variant="chips" {items} />
