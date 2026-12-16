<script lang="ts">
  import { Badge, Card } from '@peacock/ui-kit';
  import Rows from './Rows.svelte';
  import type { Route } from './types';

  let { routes }: { routes: Route[] } = $props();
</script>

<Card title="Reachable at">
  <Rows>
    {#each routes as r (r.url)}
      <li>
        <span class="grow"><strong>{r.name}</strong> <span class="dim">{r.url}</span></span>
        <span class="dim">via {r.via}</span>
        <Badge tone={r.reachable ? 'success' : 'error'}>{r.reachable ? 'Reachable' : 'Unreachable'}</Badge>
      </li>
    {/each}
  </Rows>
</Card>
