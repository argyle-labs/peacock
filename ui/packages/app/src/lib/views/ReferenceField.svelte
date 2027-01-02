<script lang="ts">
  import { PickerField, TextField, type Option, type Row } from '@peacock/ui-kit';
  import { onMount } from 'svelte';
  import { viewOf, type ViewsDocument } from './document';
  import { read } from './read';
  import { idOf, nameOf } from './value';

  interface Props {
    document: ViewsDocument;
    /** The resource whose id this field holds. */
    resource: string;
    value: string | null;
    label: string;
    required: boolean;
    description: string | undefined;
    error: string | undefined;
  }
  let { document, resource, value = $bindable(), ...field }: Props = $props();

  const view = $derived(viewOf(document, resource));
  let options = $state.raw<Option<string>[]>([]);
  let valueLabel = $state<string>();
  let failure = $state<string>();
  let busy = $state(false);
  let latest = 0;

  onMount(async () => {
    if (!view?.verbs.get || value === null) return;
    const answer = await read<Row>(`${view.path}/{id}`, { path: { id: value } });
    if (answer.kind === 'ok') valueLabel = nameOf(view, answer.data);
  });

  async function search(text: string) {
    if (!view) return;
    const load = ++latest;
    busy = true;
    const answer = await read<{ items: Row[] }>(view.path, { query: text ? { q: text } : {} });
    if (load !== latest) return;
    busy = false;
    failure = answer.kind === 'failed' ? answer.message : undefined;
    const rows = answer.kind === 'ok' ? answer.data.items : [];
    options = rows.flatMap(row => {
      const id = idOf(view, row);
      return id === undefined ? [] : [{ value: id, label: nameOf(view, row) }];
    });
  }
</script>

{#if view?.verbs.list}
  <PickerField
    {...field}
    error={field.error ?? failure}
    {options}
    {valueLabel}
    {busy}
    onsearch={(text: string) => void search(text)}
    bind:value
  />
{:else}
  <TextField {...field} bind:value={() => value ?? '', (next: string) => (value = next || null)} />
{/if}
