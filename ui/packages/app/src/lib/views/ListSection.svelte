<script lang="ts">
  import { DataTable, EmptyState, Pagination, type Row } from '@peacock/ui-kit';
  import { onMount } from 'svelte';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ResourceView, ViewColumn, ViewsDocument } from './document';
  import Findings from './Findings.svelte';
  import type { ResourceList } from './list.svelte';
  import { idOf, valueAt } from './value';
  import ViewValue from './ViewValue.svelte';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    list: ResourceList;
    title: string;
    columns: ViewColumn[];
    /** The column that names a row, and where its link leads. */
    naming?: ViewColumn | undefined;
    hrefOf?: (row: Row) => string | undefined;
  }
  let { document, view, list, title, columns, naming, hrefOf }: Props = $props();

  const shown = $derived(
    columns.map(column => ({
      ...column,
      label: column.title,
      align: column.widget === 'bytes' ? ('end' as const) : ('start' as const),
      rowHeader: column === naming,
    })),
  );
  const page = $derived(list.answer?.kind === 'ok' ? list.answer.data : undefined);
  const rows = $derived(page?.items ?? []);

  /** Keeps each row, and the focus in it, when rows come and go around it. */
  const rowKey = $derived(
    rows.every(row => idOf(view, row) !== undefined)
      ? (row: Row) => idOf(view, row) ?? ''
      : undefined,
  );

  onMount(() => void list.reload());
</script>

<Findings findings={page?.findings ?? []} />

{#if list.answer && list.answer.kind !== 'ok'}
  <AnswerNotice answer={list.answer} onretry={() => list.reload()} />
{:else if list.answer && rows.length === 0}
  <div role="status">
    <EmptyState
      title={list.search ? `Nothing matches “${list.search}”` : `No ${title}`}
      description={list.search ? 'Try another search.' : undefined}
    />
  </div>
{:else}
  <DataTable
    ariaLabel={title}
    columns={shown}
    {rows}
    {...rowKey && { rowKey }}
    loading={!list.answer}
    sort={list.sort}
    onsort={(key: string) => void list.sortBy(key)}
  >
    {#snippet cell(row: Row, column: (typeof shown)[number])}
      <ViewValue
        {document}
        {view}
        path={column.key}
        widget={column.widget}
        reference={column.reference}
        value={valueAt(row, column.key)}
        href={column.rowHeader ? hrefOf?.(row) : undefined}
      />
    {/snippet}
  </DataTable>
{/if}

{#if list.hasPrevious || list.hasNext}
  <Pagination
    ariaLabel="{title} pages"
    hasPrevious={list.hasPrevious && !list.busy}
    hasNext={list.hasNext && !list.busy}
    onprevious={() => void list.previous()}
    onnext={() => void list.next()}
  />
{/if}
