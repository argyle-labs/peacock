<script lang="ts">
  import { Badge, relTime } from '@peacock/ui-kit';
  import type { MountList } from '$lib/proposed/storage';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import { contextKind, mountHealth, sourceState } from './mountLabels';
  import ScopeChips from './ScopeChips.svelte';

  let {
    view,
    scopeHref,
    mountHref,
  }: {
    view: MountList;
    scopeHref: (system: string | null) => string;
    mountHref: (id: string) => string;
  } = $props();
</script>

<PageHead
  title={view.scope.system ? `Mounts on ${view.scope.system.name}` : 'Mounts'}
  health={view.health}
  headline={view.headline}
/>
<ScopeChips scope={view.scope} {scopeHref} />

<div class="sn-grid">
  {#each view.mounts as mount (mount.id)}
    <Card>
      <div class="sn-row top">
        <div class="sn-grow">
          <a class="sn-strong" href={mountHref(mount.id)}>{mount.name} on {mount.host.name}</a>
          <div class="sn-dim">
            {mount.target} · {mount.protocol === 'nfs4' ? 'NFS 4.2' : 'SMB 3.1.1'}
          </div>
        </div>
        <Badge tone={mountHealth[mount.health].tone}>{mountHealth[mount.health].label}</Badge>
      </div>
      <p class="sn-muted">{mount.headline}</p>
      <ol class="sn-list sources" aria-label={`Sources of ${mount.name} on ${mount.host.name}`}>
        {#each mount.sources as source (source.id)}
          <li class="source">
            <span class="rank">{source.rank}</span>
            <span class="sn-strong">{source.server.name}</span>
            <Addr value={`${source.address}:${source.path}`} />
            <Badge tone={sourceState[source.state].tone}>{sourceState[source.state].label}</Badge>
            {#if source.latencyMs !== null}<span class="sn-dim">{source.latencyMs} ms</span>{/if}
          </li>
        {/each}
      </ol>
      <div class="sn-actions">
        {#each mount.contexts as context (context.kind + context.name)}
          <Badge tone={context.live ? 'info' : 'neutral'}
            >{contextKind[context.kind]} {context.name}</Badge
          >
        {/each}
      </div>
      {#if mount.lastEvent}
        <p class="sn-dim">{relTime(mount.lastEvent.atMs).text}: {mount.lastEvent.title}</p>
      {/if}
      <a class="sn-link" href={mountHref(mount.id)}>Open {mount.name} on {mount.host.name}</a>
    </Card>
  {/each}
</div>

<style>
  .top {
    border-bottom: 0;
    padding: 0;
  }
  .sources {
    gap: var(--space-1);
  }
  .source {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .rank {
    font-weight: var(--weight-bold);
    color: var(--color-accent);
    min-width: 1.2em;
  }
</style>
