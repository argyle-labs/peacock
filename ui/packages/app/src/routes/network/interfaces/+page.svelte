<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { call, messageOf } from '$lib/proposed/client';
  import type { InterfaceList, InterfaceView } from '$lib/proposed/network';
  import InterfacesScreen from '$lib/screens/network/InterfacesScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<InterfaceList | null>(null);
  let error = $state<string | null>(null);

  const system = $derived(page.url.searchParams.get('system'));

  async function load(id: string | null) {
    try {
      view = await call('network.interface.list', { system: id });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  const flow = planFlow(() => load(system));

  function retry() {
    void load(system);
  }

  function systemHref(id: string): string {
    return `${resolve('/network/interfaces')}?system=${encodeURIComponent(id)}`;
  }

  function onMtu(iface: InterfaceView, mtu: number) {
    const target = view?.system.id;
    if (target)
      void flow.preview(() =>
        call('network.interface.plan', { system: target, name: iface.name, mtu }),
      );
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load(system);
  });
</script>

{#if view}
  <InterfacesScreen {view} busy={flow.busy} editError={flow.previewError} {systemHref} {onMtu} />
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
