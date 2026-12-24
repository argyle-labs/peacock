<script lang="ts">
  import { Badge, Card } from '@peacock/ui-kit';
  import type { Uuid } from '$lib/proposed/plan';
  import type { ReplicationList } from '$lib/proposed/storage';
  import { scopedHref } from '$lib/proposed/targets';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import { relTime } from '$lib/utils/format';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import Facts from '../shared/Facts.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import StatusBadge from '../shared/StatusBadge.svelte';
  import ScopeChips from './ScopeChips.svelte';

  let { view }: { view: ReplicationList } = $props();

  const scopeHref = (id: Uuid | null) => scopedHref('/storage/replication', id);
</script>

<ScreenHead
  title={view.title}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>
<ScopeChips scopes={view.scopes} {scopeHref} />
<AttentionList items={view.attention} />

{#each view.pairs as pair (pair.id)}
  <div id={`pair-${pair.id}`} class="pair">
    <Card title={plain(pair.title)}>
      {#snippet trailing()}
        <Badge>{pair.kindLabel}</Badge>
        <StatusBadge status={pair.status} />
      {/snippet}
      <p class="sn-strong headline"><Txt value={pair.headline} /></p>
      <dl class="roles" aria-label={`Endpoints of ${pair.name}`}>
        {#each pair.endpoints as endpoint (endpoint.id)}
          <dt>{endpoint.roleLabel}</dt>
          <dd>{nameOf(endpoint.system)}</dd>
        {/each}
      </dl>
      <Facts facts={pair.facts} label={`Facts for ${pair.name}`} />
      <h3 class="sub">Folders</h3>
      <ul class="sn-list" aria-label={`Folders of ${pair.name}`}>
        {#each pair.folders as folder (folder.id)}
          <li class="folder">
            <span class="sn-strong">{folder.label}</span>
            {#each folder.locations as location (location.system.id)}
              <span class="sn-dim">{nameOf(location.system)} <Addr value={location.path} /></span>
            {/each}
          </li>
        {/each}
      </ul>
      {#if pair.ignores.length}
        <h3 class="sub">Ignored</h3>
        <ul class="ignores" aria-label={`Ignored by ${pair.name}`}>
          {#each pair.ignores as pattern (pattern)}<li><code>{pattern}</code></li>{/each}
        </ul>
      {/if}
      {#if pair.conflicts.length}
        <h3 class="sub">Conflicting files</h3>
        <ul class="sn-list" aria-label={`Conflicting files in ${pair.name}`}>
          {#each pair.conflicts as conflict (conflict.id)}
            <li class="sn-row">
              <div class="sn-grow">
                <div class="sn-strong path"><Addr value={conflict.path} /></div>
                {#each conflict.versions as version (version.system.id)}
                  <div class="sn-dim">
                    <Txt value={version.summary} /> · {relTime(version.modifiedAt).text}
                  </div>
                {/each}
              </div>
              <Actions actions={conflict.actions} size="xs" />
            </li>
          {/each}
        </ul>
      {/if}
      <Actions actions={pair.actions} />
    </Card>
  </div>
{/each}

<style>
  .pair {
    scroll-margin-top: var(--space-4);
  }
  .headline {
    margin: 0;
  }
  .roles {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    font-size: var(--text-sm);
  }
  .roles dt {
    color: var(--color-text-muted);
    text-transform: capitalize;
  }
  .roles dd {
    margin: 0;
  }
  .sub {
    margin: 0;
    font-size: var(--text-sm);
  }
  .folder {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
  }
  .ignores {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .path {
    font-size: var(--text-sm);
  }
</style>
