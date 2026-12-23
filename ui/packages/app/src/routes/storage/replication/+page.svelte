<script lang="ts">
  import { page } from '$app/state';
  import { call, messageOf } from '$lib/proposed/client';
  import type { ReplicationDetail, ReplicationList } from '$lib/proposed/storage';
  import { scopedHref } from '$lib/proposed/targets';
  import LoadState from '$lib/screens/shared/LoadState.svelte';
  import PlanView from '$lib/screens/shared/PlanView.svelte';
  import ReplicationScreen from '$lib/screens/storage/ReplicationScreen.svelte';
  import { planFlow } from '$lib/stores/planFlow.svelte';

  let view = $state<ReplicationList | null>(null);
  let error = $state<string | null>(null);
  let working = $state(false);

  const system = $derived(page.url.searchParams.get('system'));

  async function load(scope: string | null) {
    try {
      view = await call('storage.replication.summary', { system: scope });
      error = null;
    } catch (e) {
      error = messageOf(e);
    }
  }

  async function act(request: () => Promise<unknown>) {
    working = true;
    try {
      await request();
      await load(system);
    } catch (e) {
      error = messageOf(e);
    } finally {
      working = false;
    }
  }

  const flow = planFlow(() => load(system));

  function retry() {
    void load(system);
  }

  function scopeHref(id: string | null): string {
    return scopedHref('/storage/replication', id);
  }

  function onVerify(pair: ReplicationDetail) {
    void act(() => call('storage.replication.verify', { id: pair.id }));
  }

  function onPromote(pair: ReplicationDetail) {
    void flow.preview(() => call('storage.replication.promote', { id: pair.id }));
  }

  function onResolve(pair: ReplicationDetail, conflictId: string, keep: 'a' | 'b' | 'both') {
    void act(() => call('storage.replication.conflict.resolve', { id: pair.id, conflictId, keep }));
  }

  function onConfirm(confirmation: string | null) {
    void flow.confirm(confirmation);
  }

  $effect(() => {
    void load(system);
  });
</script>

{#if view}
  <ReplicationScreen
    {view}
    busy={working || flow.busy}
    {scopeHref}
    {onVerify}
    {onPromote}
    {onResolve}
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
