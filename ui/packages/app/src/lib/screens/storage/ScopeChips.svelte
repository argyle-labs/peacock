<script lang="ts">
  import { LinkBar } from '@peacock/ui-kit';
  import type { Scope, Uuid } from '$lib/proposed/plan';
  import { nameOf } from '$lib/stores/privacy.svelte';

  let { scope, scopeHref }: { scope: Scope; scopeHref: (systemId: Uuid | null) => string } =
    $props();

  const items = $derived([
    { label: 'Fleet', href: scopeHref(null), current: scope.system === null },
    ...scope.systems.map(system => ({
      label: nameOf(system),
      href: scopeHref(system.id),
      current: scope.system?.id === system.id,
    })),
  ]);
</script>

<LinkBar label="Scope" variant="chips" {items} />
