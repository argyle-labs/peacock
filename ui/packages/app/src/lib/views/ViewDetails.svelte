<script lang="ts">
  import { KeyValueList } from '@peacock/ui-kit';
  import type { ResourceView, ViewDetail, ViewsDocument } from './document';
  import { isBlank, valueAt } from './value';
  import ViewDetails from './ViewDetails.svelte';
  import ViewValue from './ViewValue.svelte';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    fields: ViewDetail[];
    /** The object the fields are read from: the item, or an object inside it. */
    from: unknown;
    /** The path of `from` in the item, with its trailing dot. */
    prefix?: string;
    /** The heading over the list; a lone field with the same title does not repeat it. */
    heading?: string | undefined;
  }
  let { document, view, fields, from, prefix = '', heading }: Props = $props();

  const items = $derived(
    fields.map(field => ({
      ...field,
      label: field.title,
      hideLabel: fields.length === 1 && field.title === heading,
    })),
  );

  function objectsIn(field: ViewDetail): unknown[] {
    const value = valueAt(from, field.key);
    if (!field.fields?.length || isBlank(value)) return [];
    return Array.isArray(value) ? value : [value];
  }
</script>

<KeyValueList {items}>
  {#snippet value(field: ViewDetail)}
    {@const objects = objectsIn(field)}
    {#each objects as object, i (i)}
      <ViewDetails
        {document}
        {view}
        fields={field.fields ?? []}
        from={object}
        prefix="{prefix}{field.key}."
      />
    {:else}
      <ViewValue
        {document}
        {view}
        path="{prefix}{field.key}"
        widget={field.widget}
        reference={field.reference}
        value={valueAt(from, field.key)}
      />
    {/each}
  {/snippet}
</KeyValueList>
