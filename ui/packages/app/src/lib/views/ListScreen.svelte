<script lang="ts">
  import {
    DataTable,
    EmptyState,
    PageHeader,
    Pagination,
    SearchField,
    Spinner,
    type Row,
  } from '@peacock/ui-kit';
  import { onMount, untrack } from 'svelte';
  import AnswerNotice from './AnswerNotice.svelte';
  import { columnsOf, namingColumn, type ResourceView, type ViewsDocument } from './document';
  import { itemHref } from './links';
  import { ResourceList } from './list.svelte';
  import { idOf, valueAt } from './value';
  import ViewValue from './ViewValue.svelte';

  /** Draws one resource for its whole life: key it by resource. */
  let { document, view }: { document: ViewsDocument; view: ResourceView } = $props();

  const list = untrack(() => new ResourceList(view));
  const naming = $derived(namingColumn(view));
  const columns = $derived(
    columnsOf(view).map(column => ({
      ...column,
      label: column.title,
      sortable: list.sortable.includes(column.key),
      rowHeader: column === naming,
    })),
  );
  const rows = $derived(list.answer?.kind === 'ok' ? list.answer.data.items : []);

  onMount(() => {
    if (view.verbs.list) void list.reload();
  });

  function hrefOf(row: Row): string | undefined {
    const id = idOf(view, row);
    return id === undefined || !view.verbs.get ? undefined : itemHref(view.resource, id);
  }
</script>

<svelte:head><title>{view.plural} · orca</title></svelte:head>

<div class="list-screen">
  <PageHeader title={view.plural} description={view.description}>
    {#snippet trailing()}
      {#if view.verbs.list}
        <div class="search">
          <SearchField
            label="Search {view.plural}"
            placeholder="Search"
            onchange={(text: string) => void list.searchFor(text)}
          />
          {#if list.busy && list.answer}<Spinner />{/if}
        </div>
      {/if}
    {/snippet}
  </PageHeader>

  {#if !view.verbs.list}
    <AnswerNotice answer={{ kind: 'forbidden' }} onretry={() => list.reload()} />
  {:else if list.answer && list.answer.kind !== 'ok'}
    <AnswerNotice answer={list.answer} onretry={() => list.reload()} />
  {:else if list.answer && rows.length === 0}
    <div role="status">
      <EmptyState
        title={list.search ? `Nothing matches “${list.search}”` : `No ${view.plural}`}
        description={list.search ? 'Try another search.' : undefined}
      />
    </div>
  {:else}
    <DataTable
      ariaLabel={view.plural}
      {columns}
      {rows}
      loading={!list.answer}
      sort={list.sort}
      onsort={(key: string) => void list.sortBy(key)}
    >
      {#snippet cell(row: Row, column: (typeof columns)[number])}
        <ViewValue
          {document}
          {view}
          path={column.key}
          widget={column.widget}
          reference={column.reference}
          value={valueAt(row, column.key)}
          href={column.rowHeader ? hrefOf(row) : undefined}
        />
      {/snippet}
    </DataTable>
  {/if}

  {#if list.hasPrevious || list.hasNext}
    <Pagination
      hasPrevious={list.hasPrevious && !list.busy}
      hasNext={list.hasNext && !list.busy}
      onprevious={() => void list.previous()}
      onnext={() => void list.next()}
    />
  {/if}
</div>

<style>
  .list-screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .search {
    display: flex;
    align-items: center;
    flex-direction: row-reverse;
    gap: var(--space-2);
  }
  .search > :global(.field) {
    flex: 1;
  }
</style>
