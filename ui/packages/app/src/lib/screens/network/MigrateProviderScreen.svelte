<script lang="ts">
  import { Button, Card, HealthBadge } from '@peacock/ui-kit';
  import type { MigrationOption, MigrationOptions } from '$lib/proposed/network';
  import type { Uuid } from '$lib/proposed/plan';
  import { migrationHref } from '$lib/proposed/targets';
  import { nameOf } from '$lib/stores/privacy.svelte';
  import ScreenHead from '../shared/ScreenHead.svelte';
  import Txt from '../shared/Txt.svelte';

  let {
    view,
    busy,
    onExport,
  }: {
    view: MigrationOptions;
    busy: boolean;
    onExport: (option: MigrationOption, toId: Uuid) => void;
  } = $props();

  let chosen = $state<Uuid>('');
  let destination = $state<Uuid>('');

  const option = $derived(view.options.find(o => o.id === chosen) ?? null);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (option && destination) onExport(option, destination);
  }
</script>

<ScreenHead
  title={[{ text: 'Migrate a provider' }]}
  health={view.active.some(m => m.health !== 'ok') ? 'warn' : 'ok'}
  headline={[{ text: `${String(view.active.length)} in progress` }]}
/>

{#if view.active.length}
  <Card title="In progress">
    <ul class="sn-list">
      {#each view.active as migration (migration.id)}
        <li class="sn-row">
          <a class="sn-strong sn-grow" href={migrationHref(migration.id)}
            ><Txt value={migration.title} /></a
          >
          <span class="sn-muted"><Txt value={migration.headline} /></span>
          <HealthBadge health={migration.health} />
        </li>
      {/each}
    </ul>
  </Card>
{/if}

<Card title="Choose what to move">
  <form class="choose" onsubmit={submit} aria-label="Choose what to move">
    <fieldset class="options">
      <legend>Provider</legend>
      {#each view.options as candidate (candidate.id)}
        <label class="choice">
          <input
            type="radio"
            name="family"
            value={candidate.id}
            checked={chosen === candidate.id}
            onchange={() => {
              chosen = candidate.id;
              destination = '';
            }}
          />
          <span class="sn-strong">{candidate.label}</span>
          <span class="sn-muted">{candidate.fromProduct} ({nameOf(candidate.from)})</span>
          <span class="sn-dim">{candidate.kinds.join(', ')}</span>
        </label>
      {/each}
    </fieldset>
    {#if option}
      <label class="sn-field">
        Destination
        <select bind:value={destination} required>
          <option value="" disabled>Choose a destination</option>
          {#each option.to as to (to.provider.id)}
            <option value={to.provider.id}>{to.product} ({nameOf(to.provider)})</option>
          {/each}
        </select>
      </label>
    {/if}
    <div class="sn-actions">
      <Button type="submit" variant="primary" disabled={busy || !option || !destination}
        >Export and compare</Button
      >
    </div>
  </form>
</Card>

<style>
  .choose {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    font-size: var(--text-sm);
    padding-bottom: var(--space-1);
  }
  .choice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
</style>
