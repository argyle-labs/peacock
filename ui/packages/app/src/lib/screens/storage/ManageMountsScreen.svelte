<script lang="ts">
  import { Badge, Card } from '@peacock/ui-kit';
  import type { Uuid } from '$lib/proposed/plan';
  import type { MountList } from '$lib/proposed/storage';
  import { mountHref, scopedHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import { relTime } from '$lib/utils/format';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { contextKind, mountHealth, sourceState } from './labels';
  import ScopeChips from './ScopeChips.svelte';

  let { view }: { view: MountList } = $props();

  const scopeHref = (id: Uuid | null) => scopedHref('/storage/mounts', id);
</script>

<ScreenHead
  title={view.scope.system
    ? [{ text: 'Mounts on ' }, { ref: view.scope.system }]
    : [{ text: 'Mounts' }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>
<ScopeChips scope={view.scope} {scopeHref} />
<AttentionList items={view.attention} />

<div class="sn-grid">
  {#each view.mounts as mount (mount.id)}
    <Card>
      <div class="sn-row top">
        <div class="sn-grow">
          <a class="sn-strong" href={mountHref(mount.id)}
            >{nameOf(mount.share)} on {nameOf(mount.host)}</a
          >
          <div class="sn-dim"><Addr value={mount.target} /> · {mount.protocol.label}</div>
        </div>
        <Badge tone={mountHealth[mount.health].tone}>{mountHealth[mount.health].label}</Badge>
      </div>
      <p class="sn-muted"><Txt value={mount.headline} /></p>
      <ol
        class="sn-list sources"
        aria-label={`Sources of ${nameOf(mount.share)} on ${nameOf(mount.host)}`}
      >
        {#each mount.sources as source (source.id)}
          <li class="source">
            <span class="rank">{source.rank}</span>
            <span class="sn-strong">{nameOf(source.server)}</span>
            <Addr value={`${source.address}:${source.path}`} />
            <Badge tone={sourceState[source.state].tone}>{sourceState[source.state].label}</Badge>
            {#if source.latencyMs !== null}<span class="sn-dim">{source.latencyMs} ms</span>{/if}
          </li>
        {/each}
      </ol>
      <ul
        class="consumers"
        aria-label={`Consumers of ${nameOf(mount.share)} on ${nameOf(mount.host)}`}
      >
        {#each mount.contexts as context (context.id)}
          <li>
            <Badge tone={context.live ? 'info' : 'neutral'}
              >{contextKind[context.kind]} {nameOf(context.consumer)}</Badge
            >
          </li>
        {/each}
      </ul>
      {#if mount.lastEvent}
        <p class="sn-dim">
          {relTime(mount.lastEvent.at).text}: <Txt value={mount.lastEvent.title} />
        </p>
      {/if}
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
  .consumers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
