<script lang="ts">
  import { Card, HealthBadge } from '@peacock/ui-kit';
  import { resolve } from '$app/paths';
  import type { ServiceList } from '$lib/proposed/service';
  import { serviceHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  let { view }: { view: ServiceList } = $props();
</script>

<ScreenHead
  title={[{ text: 'Services' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<a class="sn-link" href={resolve('/services/new')}>New service</a>{/snippet}
</ScreenHead>
<AttentionList items={view.attention} />

<Card>
  <ul class="sn-list">
    {#each view.services as row (row.service.id)}
      <li class="sn-row">
        <div class="sn-grow">
          <a class="sn-strong" href={serviceHref(row.service.id)}>{nameOf(row.service)}</a>
          <div class="sn-dim">{row.appLabel} on {nameOf(row.host)}</div>
        </div>
        <span class="sn-muted"><Txt value={row.headline} /></span>
        <HealthBadge health={row.health} />
      </li>
    {/each}
  </ul>
</Card>
