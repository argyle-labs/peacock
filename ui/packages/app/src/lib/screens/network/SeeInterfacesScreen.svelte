<script lang="ts">
  import { Badge, Card, LinkBar } from '@peacock/ui-kit';
  import type { InterfaceList } from '$lib/proposed/network';
  import { scopedHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import Actions from '../shared/Actions.svelte';
  import Addr from '../shared/Addr.svelte';
  import AttentionList from '../shared/AttentionList.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';
  import { interfaceState } from './labels';

  let { view }: { view: InterfaceList } = $props();

  const systems = $derived(
    view.systems.map(system => ({
      label: nameOf(system),
      href: scopedHref('/network/interfaces', system.id),
      current: system.id === view.system.id,
    })),
  );
</script>

<ScreenHead
  title={[{ text: 'Interfaces on ' }, { ref: view.system }]}
  subtitle={[{ text: view.manager }]}
  health={view.health}
  headline={view.headline}
  attention={view.attention.length}
>
  {#snippet actions()}<Actions actions={view.actions} />{/snippet}
</ScreenHead>
<LinkBar label="System" variant="chips" items={systems} />
<AttentionList items={view.attention} linkTargets={false} />

<Card>
  <ul class="sn-list">
    {#each view.interfaces as iface (iface.id)}
      <li class="iface">
        <div class="sn-row head">
          <span class="sn-strong name"><Addr value={iface.name} /></span>
          <Badge>{iface.kindLabel}</Badge>
          <Badge tone={interfaceState[iface.state].tone}>{interfaceState[iface.state].label}</Badge>
          <span class="sn-dim"><Txt value={iface.summary} /></span>
          <div class="sn-grow"></div>
          <Actions actions={iface.actions} size="xs" />
        </div>
        <div class="facts">
          {#each iface.addresses as address (address.id)}<Addr value={address.cidr} />{/each}
          {#if iface.mac}<span class="sn-dim">MAC <Addr value={iface.mac} /></span>{/if}
          {#if iface.members.length}
            <span class="sn-dim"
              >Members {#each iface.members as member, i (member.id)}{#if i > 0},
                {/if}<Addr value={member.name} />{/each}</span
            >
          {/if}
          {#if iface.carries.length}
            <span class="sn-dim">Carries {iface.carries.join(', ')}</span>
          {/if}
        </div>
      </li>
    {/each}
  </ul>
</Card>

<style>
  .iface {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
    border-bottom: 1px solid var(--color-border);
  }
  .iface:last-child {
    border-bottom: 0;
  }
  .head {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .name {
    font-family: var(--font-mono);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-sm);
  }
</style>
