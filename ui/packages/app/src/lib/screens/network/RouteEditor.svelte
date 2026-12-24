<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, ToggleSwitch } from '@peacock/ui-kit';
  import type { EntityRoutes, RouteInput } from '$lib/proposed/network';
  import type { Problem } from '$lib/stores/actionFlow.svelte';
  import { nameOf } from '$lib/stores/privacy.svelte';

  let {
    view,
    problem,
    busy,
    onPreview,
    onCancel,
  }: {
    view: EntityRoutes;
    problem: Problem | null;
    busy: boolean;
    onPreview: (routes: RouteInput[]) => void;
    onCancel: () => void;
  } = $props();

  interface Draft {
    key: string;
    route: RouteInput;
  }

  let added = 0;
  let draft = $state<Draft[]>(
    untrack(() =>
      view.routes.map(({ realizations: _realizations, ...route }) => ({ key: route.id, route })),
    ),
  );
  let addKind = $state('');

  const labelOf = (route: RouteInput) =>
    route.kindLabel ?? view.routeKinds.find(k => k.kind === route.kind)?.label ?? route.kind;
  const errorAt = (i: number) =>
    problem?.field === `routes.${String(i)}` ? problem.message : null;

  function add() {
    const option = view.routeKinds.find(k => k.kind === addKind);
    if (!option) return;
    added += 1;
    draft = [...draft, { key: `new-${String(added)}`, route: $state.snapshot(option.defaults) }];
    addKind = '';
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onPreview($state.snapshot(draft).map(d => d.route));
  }
</script>

<Card title={`Edit routes of ${nameOf(view.entity)}`}>
  <form class="editor" onsubmit={submit} aria-label="Edit routes">
    {#each draft as item, i (item.key)}
      <div class="route">
        <div class="sn-form">
          <label class="sn-field grow">
            {labelOf(item.route)}
            <input
              bind:value={item.route.value}
              spellcheck="false"
              autocomplete="off"
              aria-invalid={errorAt(i) ? 'true' : undefined}
            />
          </label>
          <label class="sn-field port">
            Port
            <input
              type="number"
              value={item.route.port ?? ''}
              oninput={e => {
                const raw = e.currentTarget.value;
                item.route.port = raw === '' ? null : Number(raw);
              }}
            />
          </label>
          <span class="toggle">
            <ToggleSwitch
              checked={item.route.register === true}
              ariaLabel={`Register ${labelOf(item.route)} ${String(i + 1)}`}
              onchange={() => (item.route.register = item.route.register !== true)}
            />
            <span class="sn-dim">{item.route.register ? 'Registered' : 'Observed'}</span>
          </span>
          <Button
            size="sm"
            variant="ghost"
            ariaLabel={`Remove ${labelOf(item.route)} ${String(i + 1)}`}
            onclick={() => (draft = draft.filter(d => d.key !== item.key))}>Remove</Button
          >
        </div>
        {#if errorAt(i)}<p class="sn-error" role="alert">{errorAt(i)}</p>{/if}
      </div>
    {/each}
    <div class="sn-form">
      <label class="sn-field">
        Add a route
        <select bind:value={addKind}>
          <option value="" disabled>Choose a kind</option>
          {#each view.routeKinds as option (option.kind)}
            <option value={option.kind}>{option.label}</option>
          {/each}
        </select>
      </label>
      <Button size="sm" disabled={addKind === ''} onclick={add}>Add</Button>
    </div>
    {#if problem && !problem.field?.startsWith('routes.')}<p class="sn-error" role="alert">
        {problem.message}
      </p>{/if}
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
  .route {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .grow {
    flex: 1 1 200px;
  }
  .port {
    width: 96px;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-bottom: var(--space-2);
  }
</style>
