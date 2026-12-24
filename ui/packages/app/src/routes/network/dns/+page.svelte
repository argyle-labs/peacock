<script lang="ts">
  import { call, messageOf } from '$lib/proposed/client';
  import type { Resolution } from '$lib/proposed/network';
  import EditDnsScreen from '$lib/screens/network/EditDnsScreen.svelte';
  import ScreenFrame from '$lib/screens/shared/ScreenFrame.svelte';
  import { actionFlow, provideActionFlow } from '$lib/stores/actionFlow.svelte';
  import { useView } from '$lib/stores/view.svelte';

  const view = useView('dns.view', () => ({}));
  const flow = provideActionFlow(actionFlow(view.reload));

  let resolution = $state<Resolution | null>(null);
  let resolveError = $state<string | null>(null);
  let resolving = $state(false);
  let latest = 0;

  async function check(name: string) {
    latest += 1;
    const mine = latest;
    resolving = true;
    resolveError = null;
    try {
      const out = await call('dns.resolve', { name });
      if (mine === latest) resolution = out;
    } catch (e) {
      if (mine === latest) {
        resolution = null;
        resolveError = messageOf(e);
      }
    } finally {
      if (mine === latest) resolving = false;
    }
  }
</script>

<ScreenFrame data={view.data} error={view.error} {flow} reload={() => void view.reload()}>
  {#snippet children(data)}
    <EditDnsScreen
      view={data}
      {resolution}
      {resolveError}
      {resolving}
      onResolve={(name: string) => void check(name)}
    />
  {/snippet}
</ScreenFrame>
