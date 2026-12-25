<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, ToggleSwitch } from '@peacock/ui-kit';
  import type { FieldValue, Uuid } from '$lib/proposed/plan';
  import type {
    ReplicationEditor,
    ReplicationEngine,
    ReplicationSpec,
    DeletePolicy,
  } from '$lib/proposed/storage';
  import type { Problem } from '$lib/stores/actionFlow.svelte';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import FormFields from '../shared/FormFields.svelte';
  import ListInput from '../shared/ListInput.svelte';

  let {
    editor,
    problem,
    busy,
    onPreview,
    onCancel,
  }: {
    editor: ReplicationEditor;
    problem: Problem | null;
    busy: boolean;
    onPreview: (spec: ReplicationSpec) => void;
    onCancel: () => void;
  } = $props();

  let spec = $state<ReplicationSpec>(untrack(() => structuredClone($state.snapshot(editor.spec))));

  const engine = $derived(editor.engines.find(e => e.engine === spec.engine) ?? null);
  const systemsIn = $derived(
    spec.endpoints
      .map(endpoint => editor.systems.find(system => system.id === endpoint.systemId))
      .filter(system => system !== undefined),
  );
  const addable = $derived(
    editor.systems.filter(system => !spec.endpoints.some(e => e.systemId === system.id)),
  );
  const canAdd = $derived(
    engine?.features.includes('multi_endpoint') === true || spec.endpoints.length < 2,
  );
  let adding = $state<Uuid>('');

  const errorAt = (field: string) => (problem?.field === field ? problem.message : null);
  const rootsOf = (systemId: Uuid) => editor.roots.filter(root => root.system.id === systemId);

  function addEndpoint() {
    if (!adding) return;
    const systemId = adding;
    spec.endpoints = [...spec.endpoints, { id: null, systemId }];
    spec.folders = spec.folders.map(folder => ({
      ...folder,
      locations: [...folder.locations, { systemId, rootId: '', subpath: '' }],
    }));
    adding = '';
  }

  function removeEndpoint(systemId: Uuid) {
    spec.endpoints = spec.endpoints.filter(e => e.systemId !== systemId);
    spec.folders = spec.folders.map(folder => ({
      ...folder,
      locations: folder.locations.filter(l => l.systemId !== systemId),
    }));
    if (spec.sourceSystemId === systemId) spec.sourceSystemId = null;
  }

  function addFolder() {
    spec.folders = [
      ...spec.folders,
      {
        id: null,
        label: '',
        locations: spec.endpoints.map(e => ({ systemId: e.systemId, rootId: '', subpath: '' })),
      },
    ];
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onPreview($state.snapshot(spec));
  }
</script>

<Card title={plain(editor.title)}>
  <form class="editor" onsubmit={submit} aria-label={plain(editor.title)}>
    <label class="sn-field">
      Name
      <input
        bind:value={spec.name}
        spellcheck="false"
        autocomplete="off"
        aria-invalid={errorAt('name') ? 'true' : undefined}
      />
    </label>
    {#if errorAt('name')}<p class="sn-error" role="alert">{errorAt('name')}</p>{/if}

    <label class="sn-field">
      Engine
      <select
        value={spec.engine}
        onchange={e => {
          const next = editor.engines.find(x => x.engine === e.currentTarget.value);
          if (next) spec.engine = next.engine satisfies ReplicationEngine;
        }}
      >
        {#each editor.engines as option (option.engine)}
          <option value={option.engine}>{option.label}</option>
        {/each}
      </select>
    </label>

    <fieldset class="group">
      <legend>Endpoints</legend>
      <ul class="sn-list">
        {#each systemsIn as system (system.id)}
          <li class="sn-row">
            <span class="sn-grow">{nameOf(system)}</span>
            <Button
              size="xs"
              variant="ghost"
              ariaLabel={`Remove ${nameOf(system)} from the pair`}
              onclick={() => {
                removeEndpoint(system.id);
              }}>Remove</Button
            >
          </li>
        {/each}
      </ul>
      {#if canAdd && addable.length}
        <div class="sn-form">
          <label class="sn-field">
            Add an endpoint
            <select bind:value={adding}>
              <option value="" disabled>Choose a system</option>
              {#each addable as system (system.id)}<option value={system.id}
                  >{nameOf(system)}</option
                >{/each}
            </select>
          </label>
          <Button size="sm" disabled={!adding} onclick={addEndpoint}>Add endpoint</Button>
        </div>
      {/if}
      {#if errorAt('endpoints')}<p class="sn-error" role="alert">{errorAt('endpoints')}</p>{/if}
    </fieldset>

    <fieldset class="group">
      <legend>Direction</legend>
      <label class="choice">
        <input
          type="radio"
          name="direction"
          checked={spec.direction === 'two_way'}
          disabled={engine?.features.includes('two_way') !== true}
          onchange={() => {
            spec.direction = 'two_way';
            spec.sourceSystemId = null;
          }}
        />
        Two-way
      </label>
      {#each systemsIn as system (system.id)}
        <label class="choice">
          <input
            type="radio"
            name="direction"
            checked={spec.direction === 'one_way' && spec.sourceSystemId === system.id}
            onchange={() => {
              spec.direction = 'one_way';
              spec.sourceSystemId = system.id;
            }}
          />
          One-way from {nameOf(system)}
        </label>
      {/each}
      {#if errorAt('direction')}<p class="sn-error" role="alert">{errorAt('direction')}</p>{/if}
    </fieldset>

    <fieldset class="group">
      <legend>Folders</legend>
      {#each spec.folders as folder, f (f)}
        <div class="folder">
          <label class="sn-field">
            Folder label
            <input bind:value={folder.label} spellcheck="false" autocomplete="off" />
          </label>
          {#each folder.locations as location, l (location.systemId)}
            {@const system = editor.systems.find(s => s.id === location.systemId)}
            <div class="sn-form">
              <label class="sn-field">
                {system ? nameOf(system) : 'System'} root
                <select bind:value={location.rootId}>
                  <option value="" disabled>Choose a root</option>
                  {#each rootsOf(location.systemId) as root (root.id)}
                    <option value={root.id}>{root.label}</option>
                  {/each}
                </select>
              </label>
              <label class="sn-field grow">
                {system ? nameOf(system) : 'System'} path inside the root
                <input
                  bind:value={location.subpath}
                  spellcheck="false"
                  autocomplete="off"
                  aria-invalid={errorAt(`folders.${String(f)}.locations.${String(l)}`)
                    ? 'true'
                    : undefined}
                />
              </label>
            </div>
            {#if errorAt(`folders.${String(f)}.locations.${String(l)}`)}
              <p class="sn-error" role="alert">
                {errorAt(`folders.${String(f)}.locations.${String(l)}`)}
              </p>
            {/if}
          {/each}
          <Button
            size="xs"
            variant="ghost"
            ariaLabel={`Remove folder ${folder.label || String(f + 1)}`}
            onclick={() => {
              spec.folders = spec.folders.filter((_, i) => i !== f);
            }}>Remove folder</Button
          >
        </div>
      {/each}
      <Button size="sm" onclick={addFolder}>Add a folder</Button>
      {#if errorAt('folders')}<p class="sn-error" role="alert">{errorAt('folders')}</p>{/if}
    </fieldset>

    {#if engine?.features.includes('ignores')}
      <ListInput
        label="Ignore patterns"
        values={spec.ignores}
        invalid={errorAt('ignores') !== null}
        onchange={(next: string[]) => (spec.ignores = next)}
      />
      {#if errorAt('ignores')}<p class="sn-error" role="alert">{errorAt('ignores')}</p>{/if}
    {/if}

    <label class="sn-field">
      Deleted files
      <select
        value={spec.deletes}
        onchange={e => {
          const next = editor.deletePolicies.find(p => p.value === e.currentTarget.value);
          if (next) spec.deletes = next.value satisfies DeletePolicy;
        }}
      >
        {#each editor.deletePolicies as option (option.value)}
          <option value={option.value}>{plain(option.label)}</option>
        {/each}
      </select>
    </label>

    {#if engine?.settings.length}
      <fieldset class="group">
        <legend>{engine.label} settings</legend>
        <FormFields
          fields={engine.settings}
          values={spec.settings}
          problems={problem?.field ? [{ field: problem.field, message: problem.message }] : []}
          onchange={(id: string, value: FieldValue) =>
            (spec.settings = { ...spec.settings, [id]: value })}
        />
      </fieldset>
    {/if}

    <span class="toggle">
      <ToggleSwitch
        checked={spec.paused}
        ariaLabel="Paused"
        onchange={() => (spec.paused = !spec.paused)}
      />
      <span>Paused</span>
    </span>

    {#if problem?.field === null}<p class="sn-error" role="alert">{problem.message}</p>{/if}
    <div class="sn-actions">
      <Button variant="ghost" onclick={onCancel}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={busy}>Preview changes</Button>
    </div>
  </form>
</Card>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    min-width: 0;
  }
  legend {
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
  }
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .folder {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--color-border);
  }
  .grow {
    flex: 1 1 200px;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
</style>
