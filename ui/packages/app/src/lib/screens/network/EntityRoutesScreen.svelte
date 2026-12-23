<script lang="ts">
  import { Badge, Button, ToggleSwitch } from '@peacock/ui-kit';
  import type { EntityRoutes, RouteInput, RouteKind } from '$lib/proposed/network';
  import Addr from '../shared/Addr.svelte';
  import Card from '../shared/Card.svelte';
  import PageHead from '../shared/PageHead.svelte';
  import { contexts, entityKind, realization, routeKind, routeKinds } from './networkLabels';

  let {
    view,
    busy,
    editError,
    onRepair,
    onPreview,
  }: {
    view: EntityRoutes;
    busy: boolean;
    editError: string | null;
    onRepair: () => void;
    onPreview: (routes: RouteInput[]) => void;
  } = $props();

  let editing = $state(false);
  let draft = $state<RouteInput[]>([]);
  let addKind = $state<RouteKind>('public_fqdn');

  const missingKinds = $derived(routeKinds.filter(kind => !draft.some(r => r.kind === kind)));

  function startEdit() {
    draft = view.routes.map(r => ({
      kind: r.kind,
      value: r.value,
      port: r.port,
      register: r.register,
    }));
    editing = true;
  }

  $effect(() => {
    const first = missingKinds[0];
    if (first && !missingKinds.includes(addKind)) addKind = first;
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    onPreview(draft);
  }

  const cell = (
    route: EntityRoutes['routes'][number],
    context: (typeof contexts)[number]['context'],
  ) => route.realizations.find(r => r.context === context);
</script>

<PageHead
  title={`${view.entity.name} routes`}
  subtitle={`${entityKind[view.entity.kind]}${view.parent && view.parent.id !== view.entity.id ? ` on ${view.parent.name}` : ''}`}
  health={view.health}
  headline={view.headline}
>
  {#snippet actions()}
    {#if view.health !== 'ok'}
      <Button variant="primary" disabled={busy} onclick={onRepair}>Repair drift</Button>
    {/if}
    <Button disabled={editing} onclick={startEdit}>Edit routes</Button>
  {/snippet}
</PageHead>

<Card title="Where each route is realized">
  <div class="sn-scroll">
    <table class="sn-table matrix">
      <thead>
        <tr>
          <th scope="col">Route</th>
          {#each contexts as c (c.context)}<th scope="col">{c.label}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each view.routes as route (route.id)}
          <tr>
            <th scope="row">
              <div class="kind">{routeKind[route.kind]}</div>
              <Addr
                value={route.port
                  ? `${route.value.includes(':') ? `[${route.value}]` : route.value}:${String(route.port)}`
                  : route.value}
              />
              <div class="sn-dim">
                {route.register ? 'registered' : 'observed'} · {route.source}
              </div>
            </th>
            {#each contexts as c (c.context)}
              {@const r = cell(route, c.context)}
              <td>
                {#if r && r.state !== 'unused'}
                  <div class="provider">{r.provider}</div>
                  <Badge tone={realization[r.state].tone}>{realization[r.state].label}</Badge>
                  <div class="sn-dim detail"><Addr value={r.detail} /></div>
                {:else}
                  <span class="sn-dim" title="This route has no record in this context">—</span>
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</Card>

{#if editing}
  <Card title="Edit routes">
    <form class="editor" onsubmit={submit}>
      {#each draft as route, i (route.kind)}
        <div class="sn-form route">
          <label class="sn-field grow">
            {routeKind[route.kind]}
            <input bind:value={route.value} spellcheck="false" autocomplete="off" />
          </label>
          <span class="register">
            <ToggleSwitch
              checked={route.register}
              ariaLabel={`Register ${routeKind[route.kind]}`}
              onchange={() => (route.register = !route.register)}
            />
            <span class="sn-dim">{route.register ? 'Registered' : 'Observed'}</span>
          </span>
          <Button
            size="sm"
            variant="ghost"
            ariaLabel={`Remove ${routeKind[route.kind]}`}
            onclick={() => (draft = draft.filter((_, j) => j !== i))}>Remove</Button
          >
        </div>
      {/each}
      {#if missingKinds.length}
        <div class="sn-form">
          <label class="sn-field">
            Add a route
            <select bind:value={addKind}>
              {#each missingKinds as kind (kind)}<option value={kind}>{routeKind[kind]}</option
                >{/each}
            </select>
          </label>
          <Button
            size="sm"
            onclick={() =>
              (draft = [...draft, { kind: addKind, value: '', port: 443, register: true }])}
            >Add</Button
          >
        </div>
      {/if}
      {#if editError}<p class="sn-error" role="alert">{editError}</p>{/if}
      <div class="sn-actions">
        <Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy}>Preview changes</Button>
      </div>
    </form>
  </Card>
{/if}

<style>
  .matrix th[scope='row'] {
    min-width: 200px;
  }
  .matrix td {
    min-width: 130px;
  }
  .kind {
    font-weight: var(--weight-semibold);
    color: var(--color-text);
  }
  .provider {
    font-weight: var(--weight-medium);
    margin-bottom: var(--space-1);
  }
  .detail {
    margin-top: var(--space-1);
  }
  .editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .route {
    flex-wrap: nowrap;
  }
  .grow {
    flex: 1 1 auto;
  }
  .register {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-bottom: var(--space-2);
  }
  @media (max-width: 640px) {
    .route {
      flex-wrap: wrap;
    }
  }
</style>
