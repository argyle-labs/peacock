<script lang="ts">
  import { call, messageOf } from '$lib/proposed/client';
  import type { MigrationOption, MigrationView } from '$lib/proposed/network';
  import MigrateScreen from '$lib/screens/network/MigrateScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let options = $state<MigrationOption[] | null>(null);
  let view = $state<MigrationView | null>(null);
  let error = $state<string | null>(null);
  let working = $state(false);

  async function load() {
    try {
      options = (await call('network.migration.options', {})).options;
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  async function step(request: () => Promise<MigrationView>) {
    working = true;
    error = null;
    try {
      view = await request();
    } catch (e) {
      error = messageOf(e);
    } finally {
      working = false;
    }
  }

  const flow = planFlow(async () => {
    const id = view?.id;
    if (id) await step(() => call('network.migration.view', { id }));
  });

  function retry() {
    void load();
  }

  function onExport(option: MigrationOption, to: string) {
    void step(() =>
      call('network.migration.plan', { family: option.family, from: option.from.name, to }),
    );
  }

  function onStage() {
    const id = view?.id;
    if (id) void step(() => call('network.migration.stage', { id }));
  }

  function onCutover() {
    const id = view?.id;
    if (id) void flow.preview(() => call('network.migration.cutover', { id }));
  }

  function onRollback() {
    const id = view?.id;
    if (id) void step(() => call('network.migration.rollback', { id }));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load();
  });
</script>

{#if options}
  <MigrateScreen
    {options}
    {view}
    busy={working || flow.busy}
    error={error ?? flow.previewError}
    {onExport}
    {onStage}
    {onCutover}
    {onRollback}
  />
{:else}
  <LoadState {error} onRetry={retry} />
{/if}

<PlanView
  plan={flow.plan}
  busy={flow.busy}
  error={flow.error}
  result={flow.result}
  {onConfirm}
  onClose={flow.close}
/>
