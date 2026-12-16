<script lang="ts">
  import { Button, Icon, Modal } from '@peacock/ui-kit';
  import { actions, design, systemById } from './source.svelte';
  import type { MountLevel, Service, Share } from './types';

  let { service, open, onclose }: { service: Service; open: boolean; onclose: () => void } =
    $props();

  const STEPS = ['Share', 'Level', 'Preview', 'Done'] as const;
  const LEVELS: { value: MountLevel; label: string; sub: string }[] = [
    { value: 'service', label: 'This service only', sub: 'Mounted into the container.' },
    { value: 'guest', label: 'The guest', sub: 'Every service on the guest can use it.' },
    { value: 'host', label: 'The host', sub: 'Mounted on the host and passed through.' },
  ];

  let step = $state(0);
  let share = $state<Share | null>(null);
  let level = $state<MountLevel>('service');
  let readOnly = $state(false);

  const host = $derived(systemById(service.host));
  const mounted = $derived(new Set(service.mounts.map(m => m.shareId)));
  const shares = $derived(
    design()
      .systems.flatMap(s => s.shares.map(sh => ({ sh, on: s.name })))
      .filter(x => !mounted.has(x.sh.id)),
  );
  const path = $derived(share ? `/mnt/${share.name}` : '');

  function reset() {
    step = 0;
    share = null;
    level = 'service';
    readOnly = false;
  }

  function close() {
    reset();
    onclose();
  }

  function mount() {
    if (!share) return;
    actions().mount(service.id, { shareId: share.id, path, level, readOnly });
    step = 3;
  }
</script>

<Modal {open} title="Mount a share" onclose={close}>
  <ol class="steps">
    {#each STEPS as s, i (s)}<li class:on={i === step} class:past={i < step}>{s}</li>{/each}
  </ol>

  {#if step === 0}
    <ul class="choices">
      {#each shares as x (x.sh.id)}
        <li>
          <button type="button" class:picked={share?.id === x.sh.id} onclick={() => (share = x.sh)}>
            <Icon name={x.sh.protocol} size={22} label="" />
            <span><strong>{x.sh.name}</strong> on {x.on} <small>{x.sh.protocol.toUpperCase()} · {x.sh.path}</small></span>
          </button>
        </li>
      {:else}
        <li class="small">Every share is already mounted here.</li>
      {/each}
    </ul>
    <div class="bar">
      <Button variant="ghost" onclick={close}>Cancel</Button>
      <Button variant="primary" disabled={!share} onclick={() => (step = 1)}>Next</Button>
    </div>
  {:else if step === 1}
    <ul class="choices">
      {#each LEVELS as l (l.value)}
        <li>
          <button type="button" class:picked={level === l.value} onclick={() => (level = l.value)}>
            <span><strong>{l.label}</strong> <small>{l.sub}</small></span>
          </button>
        </li>
      {/each}
    </ul>
    <label class="ro"><input type="checkbox" bind:checked={readOnly} /> Read-only</label>
    <div class="bar">
      <Button variant="ghost" onclick={() => (step = 0)}>Back</Button>
      <Button variant="primary" onclick={() => (step = 2)}>Next</Button>
    </div>
  {:else if step === 2 && share}
    <dl class="preview">
      <dt>Share</dt><dd>{share.name} · {share.protocol.toUpperCase()}</dd>
      <dt>Source</dt><dd>{share.path}</dd>
      <dt>Mounted on</dt><dd>{level === 'service' ? service.name : level === 'guest' ? (host?.name ?? '') : (host?.parent ? systemById(host.parent)?.name : host?.name) ?? ''}</dd>
      <dt>Path</dt><dd>{path}</dd>
      <dt>Access</dt><dd>{readOnly ? 'Read-only' : 'Read and write'}</dd>
    </dl>
    <div class="bar">
      <Button variant="ghost" onclick={() => (step = 1)}>Back</Button>
      <Button variant="primary" onclick={mount}>Mount</Button>
    </div>
  {:else}
    <p class="done" role="status">✓ {share?.name} is mounted at {path}.</p>
    <div class="bar"><Button variant="primary" onclick={close}>Done</Button></div>
  {/if}
</Modal>

<style>
  .steps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0 0 var(--space-4);
    padding: 0;
    list-style: none;
    font-size: var(--text-sm);
    color: var(--color-text-faint);
  }
  .steps .on {
    color: var(--color-accent);
    font-weight: var(--weight-semibold);
  }
  .steps .past {
    color: var(--color-text-dim);
  }
  .choices {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .choices button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .choices button.picked {
    border-color: var(--color-accent);
    background: var(--color-accent-soft);
  }
  small,
  .small {
    display: block;
    color: var(--color-text-dim);
    font-size: var(--text-xs);
    overflow-wrap: anywhere;
  }
  .ro {
    display: block;
    margin-top: var(--space-3);
    font-size: var(--text-sm);
  }
  .preview {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  dt {
    color: var(--color-text-dim);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .done {
    color: var(--color-success);
    font-weight: var(--weight-semibold);
  }
  .bar {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }
</style>
