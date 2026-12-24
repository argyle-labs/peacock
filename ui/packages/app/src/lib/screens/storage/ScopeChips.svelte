<script lang="ts">
  import { LinkBar } from '@peacock/ui-kit';
  import type { ScopeOption } from '$lib/proposed/page';
  import type { Uuid } from '$lib/proposed/plan';
  import { plain } from '$lib/stores/privacy.svelte';

  let {
    scopes,
    scopeHref,
  }: { scopes: ScopeOption[]; scopeHref: (systemId: Uuid | null) => string } = $props();

  const items = $derived(
    scopes.map(scope => ({
      label: plain(scope.label),
      href: scopeHref(scope.id),
      current: scope.current,
    })),
  );
</script>

<LinkBar label="Scope" variant="chips" {items} />
