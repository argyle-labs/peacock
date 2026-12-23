<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import VerbScreen from '$lib/screens/control/VerbScreen.svelte';
  import { canRun } from '$lib/control/catalog';
  import { CatalogState } from '$lib/control/catalogState.svelte';
  import { entityOptions } from '$lib/control/entities';
  import { initialValue, type FormValue } from '$lib/control/form';
  import { VerbFlow } from '$lib/control/verbFlow.svelte';

  const control = new CatalogState();

  onMount(() => {
    control.load();
  });

  const name = $derived(page.params.verb ?? '');
  const verb = $derived(control.catalog?.verbs.find(v => v.name === name) ?? null);
  const peer = $derived(page.url.searchParams.get('_peer'));
  const on = $derived(page.url.searchParams.get('_on'));
  const prefill = $derived(
    Object.fromEntries([...page.url.searchParams].filter(([k]) => !k.startsWith('_'))),
  );
  const flow = $derived(verb ? new VerbFlow(verb, peer) : null);

  let value = $state<FormValue>({});

  function onChange(field: string, v: unknown) {
    value = { ...value, [field]: v };
  }

  $effect(() => {
    if (verb) value = initialValue(verb.input, prefill);
  });
</script>

<svelte:head><title>{name} · orca</title></svelte:head>

{#if verb && flow}
  <VerbScreen
    view={{
      verb,
      on,
      allowed: canRun(verb, control.role),
      value,
      fieldErrors: flow.fieldErrors,
      error: flow.error,
      busy: flow.busy,
      result: flow.result,
      preview: flow.preview,
      planError: flow.planError,
      applied: flow.applied,
    }}
    loadOptions={entityOptions}
    {onChange}
    onSubmit={() => void flow.submit(value)}
    onConfirm={() => void flow.confirm()}
    onClose={() => {
      flow.close();
    }}
  />
{:else if control.error}
  <p class="message" role="alert">{control.error}</p>
{:else if control.catalog}
  <p class="message">orca {control.catalog.version} has no verb named {name}.</p>
{:else}
  <p class="message">Loading {name}…</p>
{/if}

<style>
  .message {
    padding: var(--space-5);
    color: var(--color-text-muted);
  }
</style>
