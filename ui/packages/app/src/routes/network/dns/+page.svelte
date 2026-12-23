<script lang="ts">
  import { call, messageOf } from '$lib/proposed/client';
  import type { DnsRecordPlanArgs, DnsView, Resolution } from '$lib/proposed/network';
  import { entityHref } from '$lib/proposed/targets';
  import DnsScreen from '$lib/screens/network/DnsScreen.svelte';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<DnsView | null>(null);
  let error = $state<string | null>(null);
  let resolution = $state<Resolution | null>(null);
  let resolveError = $state<string | null>(null);
  let resolving = $state(false);

  async function load() {
    try {
      view = await call('dns.view', {});
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  async function check(name: string) {
    resolving = true;
    resolveError = null;
    try {
      resolution = await call('dns.resolve', { name });
    } catch (e) {
      resolution = null;
      resolveError = messageOf(e);
    } finally {
      resolving = false;
    }
  }

  const flow = planFlow(() => load());

  function retry() {
    void load();
  }

  function onResolve(name: string) {
    void check(name);
  }

  function onRecord(record: DnsRecordPlanArgs) {
    void flow.preview(() => call('dns.record.plan', record));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load();
  });
</script>

{#if view}
  <DnsScreen
    {view}
    {resolution}
    {resolveError}
    recordError={flow.previewError}
    busy={resolving || flow.busy}
    {entityHref}
    {onResolve}
    {onRecord}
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
