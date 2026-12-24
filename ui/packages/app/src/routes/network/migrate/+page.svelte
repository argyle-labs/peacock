<script lang="ts">
  import { goto } from '$app/navigation';
  import { call, messageOf } from '$lib/proposed/client';
  import type { MigrationOption } from '$lib/proposed/network';
  import type { Uuid } from '$lib/proposed/plan';
  import { migrationHref } from '$lib/proposed/targets';
  import MigrateProviderScreen from '$lib/screens/network/MigrateProviderScreen.svelte';
  import PageError from '$lib/screens/shared/PageError.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('network.migration.options', () => ({}));
  const flow = provideActionFlow(actionFlow(view.reload));

  let busy = $state(false);
  let exportError = $state<string | null>(null);

  async function start(option: MigrationOption, toId: Uuid) {
    busy = true;
    exportError = null;
    try {
      const migration = await call('network.migration.plan', { optionId: option.id, toId });
      await goto(migrationHref(migration.id));
    } catch (e) {
      exportError = messageOf(e);
    } finally {
      busy = false;
    }
  }
</script>

<PageError message={exportError} />
<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    <MigrateProviderScreen
      view={data}
      {busy}
      onExport={(option: MigrationOption, toId: Uuid) => void start(option, toId)}
    />
  {/snippet}
</ScreenFrame>
