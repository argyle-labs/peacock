<script lang="ts">
  import { Badge, Bytes, Link } from '@peacock/ui-kit';
  import type { FieldWidget } from '$lib/client/types.gen';
  import type { ResourceView, ViewsDocument } from './document';
  import { referenceHref } from './links';
  import { formatValue, isBlank, statusTone } from './value';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    /** The field's path from the top of the item. */
    path: string;
    widget: FieldWidget;
    reference?: string | null | undefined;
    value: unknown;
    /** Makes the whole value a link, as for the column that names a row. */
    href?: string | undefined;
  }
  let { document, view, path, widget, reference, value, href }: Props = $props();

  const values = $derived<unknown[]>(Array.isArray(value) && reference ? value : [value]);
</script>

{#each values as one, i (i)}
  {@const target = href ?? referenceHref(document, reference, one)}
  {#if isBlank(one)}
    {formatValue(one, widget)}
  {:else if widget === 'bytes' && typeof one === 'number'}
    <Bytes value={one} />
  {:else if target}
    <Link href={target}>{formatValue(one, widget)}</Link>
  {:else if path === view.status?.field}
    <Badge tone={statusTone(view, one)}>{formatValue(one, widget)}</Badge>
  {:else}
    {formatValue(one, widget)}
  {/if}
{/each}
