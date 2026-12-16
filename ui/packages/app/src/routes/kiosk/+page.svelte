<script lang="ts">
  import { Button, Card, ToggleSwitch } from '@peacock/ui-kit';
  import Empty from '$lib/design/Empty.svelte';
  import PageHeader from '$lib/design/PageHeader.svelte';
  import { actions as act, design } from '$lib/design/source.svelte';

  const home = $derived(design().home);
</script>

<svelte:head><title>Home control · orca</title></svelte:head>

{#if home.lights.length === 0}
  <PageHeader title="Home control" />
  <Empty text="No rooms are set up yet." />
{:else}
  <PageHeader title={home.room} sub="Home control" />
  <div class="kiosk">
    <Card title="Scenes">
      <div class="scenes">
        {#each home.scenes as scene (scene)}
          <button type="button" class="scene" aria-pressed={home.activeScene === scene} onclick={() => { act().runScene(scene); }}>{scene}</button>
        {/each}
      </div>
    </Card>

    <Card title="Playing">
      <p class="title">{home.playing.title}</p>
      <p class="dim">{home.playing.device} · {home.playing.position}</p>
      <Button variant="primary" onclick={() => { act().togglePlayback(); }}>{home.playing.paused ? 'Play' : 'Pause'}</Button>
    </Card>

    <Card title="Lights">
      <ul class="lights">
        {#each home.lights as light (light.id)}
          <li class:on={light.on}>
            <span class="name">{light.name}</span>
            <span class="dim">{light.on ? `${String(light.level)}%` : 'Off'}</span>
            <input
              type="range"
              min="0"
              max="100"
              value={light.level}
              aria-label={`${light.name} brightness`}
              oninput={e => { const v = Number(e.currentTarget.value); act().setLight(light.id, v > 0, v); }}
            />
            <ToggleSwitch checked={light.on} ariaLabel={`${light.name} on`} onchange={() => { act().setLight(light.id, !light.on, light.level || 50); }} />
          </li>
        {/each}
      </ul>
    </Card>
  </div>
{/if}

<style>
  .kiosk {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
    gap: var(--space-4);
    align-items: start;
  }
  .scenes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .scene {
    min-height: 4.5rem;
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-lg);
    font-weight: var(--weight-semibold);
    cursor: pointer;
  }
  .scene[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--color-accent-soft);
  }
  .title {
    margin: 0;
    font-size: var(--text-xl);
    font-weight: var(--weight-semibold);
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  .lights {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .lights li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--color-border);
  }
  .lights li:first-child {
    border-top: 0;
  }
  .name {
    font-weight: var(--weight-medium);
  }
  input[type='range'] {
    width: 100%;
    accent-color: var(--color-accent);
  }
</style>
