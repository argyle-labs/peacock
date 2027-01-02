<script lang="ts">
  import { KeyValueList, Notice } from '@peacock/ui-kit';
  import type { ExecutionPlan } from '$lib/client/types.gen';

  let { plan }: { plan: ExecutionPlan } = $props();

  const changes = $derived(
    (plan.changes ?? []).map((change, i) => ({
      key: String(i),
      label: change.target,
      value: [change.action, change.detail].filter(Boolean).join(' · '),
    })),
  );
</script>

<p>{plan.summary}</p>
{#if !plan.detailed}
  <Notice tone="warning" title="orca does not list the changes of this operation" />
{:else if changes.length > 0}
  <KeyValueList items={changes} />
{:else}
  <Notice tone="info" title="This changes nothing" />
{/if}
{#each plan.refusals ?? [] as refusal, i (i)}
  <Notice tone="error" title={refusal.item} description={refusal.reason} />
{/each}

<style>
  p {
    margin: 0;
  }
</style>
