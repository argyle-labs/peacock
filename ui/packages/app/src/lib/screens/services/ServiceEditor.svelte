<script lang="ts">
  import { untrack } from 'svelte';
  import { Badge, Button, Card, ToggleSwitch } from '@peacock/ui-kit';
  import type { FieldValue, Uuid } from '$lib/proposed/plan';
  import type {
    AddressMode,
    Runtime,
    SeamKind,
    ServiceDraft,
    ServiceSpec,
  } from '$lib/proposed/service';
  import type { Problem } from '$lib/stores/actionFlow.svelte';
  import { nameOf, plain } from '$lib/stores/privacy.svelte';
  import FormFields from '../shared/FormFields.svelte';
  import Txt from '../shared/Txt.svelte';

  let {
    draft,
    problem,
    busy,
    creating,
    onApp,
    onPreview,
    onCancel,
  }: {
    draft: ServiceDraft;
    problem: Problem | null;
    busy: boolean;
    creating: boolean;
    onApp: (appId: Uuid) => void;
    onPreview: (spec: ServiceSpec) => void;
    onCancel: () => void;
  } = $props();

  type Step = 'app' | 'placement' | 'network' | 'routes' | 'storage' | 'users' | 'backup';
  const steps: { id: Step; label: string; seam: SeamKind | null }[] = [
    { id: 'app', label: 'App', seam: null },
    { id: 'placement', label: 'Target', seam: 'placement' },
    { id: 'network', label: 'Network', seam: 'network' },
    { id: 'routes', label: 'Routes', seam: 'routes' },
    { id: 'storage', label: 'Storage', seam: 'storage' },
    { id: 'users', label: 'Users', seam: 'app' },
    { id: 'backup', label: 'Backups', seam: 'backup' },
  ];

  let spec = $state<ServiceSpec>(untrack(() => structuredClone($state.snapshot(draft.spec))));
  let step = $state<Step>('app');
  let opened: ServiceDraft | null = null;

  $effect(() => {
    if (draft === opened) return;
    opened = draft;
    spec = structuredClone($state.snapshot(draft.spec));
  });

  const stepOfField = (field: string): Step =>
    field === 'name' || field === 'appId'
      ? 'app'
      : field.startsWith('placement.')
        ? 'placement'
        : field.startsWith('network.')
          ? 'network'
          : field.startsWith('routes.')
            ? 'routes'
            : field.startsWith('storage.')
              ? 'storage'
              : field.startsWith('app.')
                ? 'users'
                : 'backup';

  $effect(() => {
    const field = problem?.field;
    if (field) step = stepOfField(field);
  });

  const index = $derived(steps.findIndex(s => s.id === step));
  const seam = $derived(steps.find(s => s.id === step)?.seam ?? null);
  const errorAt = (field: string) => (problem?.field === field ? problem.message : null);
  const target = $derived(draft.targets.find(t => t.system.id === spec.placement.targetId) ?? null);
  const appFieldsProblem = $derived(
    problem?.field?.startsWith('app.') ? { ...problem, field: problem.field.slice(4) } : null,
  );
  const runtimes: Record<Runtime, string> = { lxc: 'LXC', docker: 'Docker', vm: 'VM' };
  const modes: Record<AddressMode, string> = {
    dhcp_reservation: 'DHCP reservation',
    static: 'Static address',
    dhcp: 'DHCP, no reservation',
  };

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (creating && index < steps.length - 1) {
      step = steps[index + 1]?.id ?? step;
      return;
    }
    onPreview($state.snapshot(spec));
  }
</script>

{#snippet error(field: string)}
  {#if errorAt(field)}<p class="sn-error" role="alert">{errorAt(field)}</p>{/if}
{/snippet}

<Card title={plain(draft.title)}>
  <nav class="steps" aria-label="Steps">
    {#each steps as s, i (s.id)}
      <button
        type="button"
        class="step"
        aria-current={s.id === step ? 'step' : undefined}
        disabled={creating && i > index}
        onclick={() => (step = s.id)}>{i + 1}. {s.label}</button
      >
    {/each}
  </nav>
  {#if seam}
    <ul class="providers" aria-label="Providers">
      {#each draft.providers[seam] as p (p.id)}<li><Badge>{nameOf(p)}</Badge></li>{/each}
    </ul>
  {/if}
  <form class="editor" onsubmit={submit} aria-label={plain(draft.title)}>
    {#if step === 'app'}
      <fieldset class="group">
        <legend>App</legend>
        {#each draft.apps as app (app.id)}
          <label class="choice">
            <input
              type="radio"
              name="app"
              checked={spec.appId === app.id}
              disabled={!creating}
              onchange={() => {
                onApp(app.id);
              }}
            />
            <span class="sn-strong">{app.label}</span>
            <span class="sn-dim"><Txt value={app.summary} /></span>
          </label>
        {/each}
      </fieldset>
      <label class="sn-field">
        Name
        <input bind:value={spec.name} spellcheck="false" autocomplete="off" disabled={!creating} />
      </label>
      {@render error('name')}
    {:else if step === 'placement'}
      <label class="sn-field">
        System
        <select bind:value={spec.placement.targetId}>
          {#each draft.targets as option (option.system.id)}
            <option value={option.system.id} disabled={!option.fits}
              >{nameOf(option.system)} · {plain(option.note)}</option
            >
          {/each}
        </select>
      </label>
      {@render error('placement.targetId')}
      <label class="sn-field">
        Runs as
        <select bind:value={spec.placement.runtime}>
          {#each target?.runtimes ?? [] as runtime (runtime)}<option value={runtime}
              >{runtimes[runtime]}</option
            >{/each}
        </select>
      </label>
      <label class="sn-field">
        Version
        <select bind:value={spec.placement.version}>
          {#each draft.apps.find(a => a.id === spec.appId)?.versions ?? [] as version (version)}
            <option value={version}>{version}</option>
          {/each}
        </select>
      </label>
      <div class="sn-form">
        <label class="sn-field"
          >CPU cores <input type="number" bind:value={spec.placement.cpu} /></label
        >
        <label class="sn-field"
          >Memory in MB <input type="number" bind:value={spec.placement.memoryMb} /></label
        >
        <label class="sn-field"
          >Disk in GB <input type="number" bind:value={spec.placement.diskGb} /></label
        >
      </div>
      {@render error('placement.cpu')}
      {@render error('placement.memoryMb')}
      <span class="toggle">
        <ToggleSwitch
          checked={spec.placement.start}
          ariaLabel="Start once created"
          onchange={() => (spec.placement.start = !spec.placement.start)}
        />
        <span>Start once created</span>
      </span>
    {:else if step === 'network'}
      <label class="sn-field">
        Address
        <select bind:value={spec.network.mode}>
          {#each Object.entries(modes) as [value, label] (value)}<option {value}>{label}</option
            >{/each}
        </select>
      </label>
      {#if spec.network.mode !== 'dhcp'}
        <label class="sn-field">
          IPv4 address
          <input bind:value={spec.network.address} spellcheck="false" autocomplete="off" />
        </label>
        {@render error('network.address')}
      {/if}
      <label class="sn-field">
        VLAN
        <select bind:value={spec.network.vlanId}>
          {#each draft.vlans as vlan (vlan.id)}<option value={vlan.id}>{vlan.label}</option>{/each}
        </select>
      </label>
    {:else if step === 'routes'}
      <label class="sn-field">
        FQDN
        <input bind:value={spec.routes.fqdn} spellcheck="false" autocomplete="off" />
      </label>
      {@render error('routes.fqdn')}
      <span class="toggle">
        <ToggleSwitch
          checked={spec.routes.tailnet}
          ariaLabel="On the tailnet"
          onchange={() => (spec.routes.tailnet = !spec.routes.tailnet)}
        />
        <span>On the tailnet</span>
      </span>
      {#if spec.routes.tailnet}
        <label class="sn-field">
          Tailnet name
          <input bind:value={spec.routes.tailnetName} spellcheck="false" autocomplete="off" />
        </label>
        {@render error('routes.tailnetName')}
      {/if}
      <span class="toggle">
        <ToggleSwitch
          checked={spec.routes.publicFqdn !== null}
          ariaLabel="Public on the internet"
          onchange={() => (spec.routes.publicFqdn = spec.routes.publicFqdn === null ? '' : null)}
        />
        <span>Public on the internet</span>
      </span>
      {#if spec.routes.publicFqdn !== null}
        <label class="sn-field">
          Public FQDN
          <input bind:value={spec.routes.publicFqdn} spellcheck="false" autocomplete="off" />
        </label>
        {@render error('routes.publicFqdn')}
      {/if}
    {:else if step === 'storage'}
      {#each spec.storage as mount, i (i)}
        <div class="sn-form">
          <label class="sn-field">
            Share
            <select bind:value={mount.shareId}>
              {#each draft.shares as option (option.share.id)}
                <option value={option.share.id}
                  >{nameOf(option.share)} · {plain(option.summary)}</option
                >
              {/each}
            </select>
          </label>
          <label class="sn-field">
            Path inside
            <input bind:value={mount.path} spellcheck="false" autocomplete="off" />
          </label>
          <span class="toggle">
            <ToggleSwitch
              checked={mount.readOnly}
              ariaLabel={`Read-only ${String(i + 1)}`}
              onchange={() => (mount.readOnly = !mount.readOnly)}
            />
            <span>Read-only</span>
          </span>
          <Button
            size="xs"
            variant="ghost"
            ariaLabel={`Remove share ${String(i + 1)}`}
            onclick={() => {
              spec.storage = spec.storage.filter((_, j) => j !== i);
            }}>Remove</Button
          >
        </div>
        {@render error(`storage.${String(i)}.shareId`)}
        {@render error(`storage.${String(i)}.path`)}
      {/each}
      <Button
        size="sm"
        onclick={() => {
          spec.storage = [
            ...spec.storage,
            { id: null, shareId: draft.shares[0]?.share.id ?? '', path: '', readOnly: false },
          ];
        }}>Add a share</Button
      >
    {:else if step === 'users'}
      <FormFields
        fields={draft.appFields}
        values={spec.app}
        problem={appFieldsProblem}
        onchange={(id: string, value: FieldValue) => (spec.app = { ...spec.app, [id]: value })}
      />
    {:else}
      <span class="toggle">
        <ToggleSwitch
          checked={spec.backup.enabled}
          ariaLabel="Back up"
          onchange={() => (spec.backup.enabled = !spec.backup.enabled)}
        />
        <span>Back up</span>
      </span>
      {#if spec.backup.enabled}
        <label class="sn-field">
          Schedule (cron)
          <input bind:value={spec.backup.schedule} spellcheck="false" autocomplete="off" />
        </label>
        <label class="sn-field">
          To
          <select bind:value={spec.backup.targetId}>
            {#each draft.backupTargets as option (option.id)}<option value={option.id}
                >{nameOf(option)}</option
              >{/each}
          </select>
        </label>
      {/if}
    {/if}
    {#if problem?.field === null}<p class="sn-error" role="alert">{problem.message}</p>{/if}
    <div class="sn-actions">
      <Button variant="ghost" onclick={onCancel}>Cancel</Button>
      {#if creating && index > 0}
        <Button
          onclick={() => {
            step = steps[index - 1]?.id ?? step;
          }}>Back</Button
        >
      {/if}
      <Button type="submit" variant="primary" disabled={busy}
        >{creating && index < steps.length - 1 ? 'Next' : 'Preview plan'}</Button
      >
    </div>
  </form>
</Card>

<style>
  .steps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .step {
    background: transparent;
    border: 1px solid var(--color-border);
    border-radius: 999px;
    color: var(--color-text-muted);
    cursor: pointer;
    font: inherit;
    font-size: var(--text-xs);
    padding: var(--space-1) var(--space-3);
  }
  .step[aria-current='step'] {
    background: var(--color-accent);
    border-color: var(--color-accent);
    color: var(--color-bg);
  }
  .step:disabled {
    cursor: default;
    opacity: 0.5;
  }
  .providers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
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
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
</style>
