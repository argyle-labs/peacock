<script lang="ts">
  import { LiveStatus, PageHeader, SearchField, Spinner, type Row } from '@peacock/ui-kit';
  import { onMount, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { allowed } from './access';
  import AnswerNotice from './AnswerNotice.svelte';
  import { columnsOf, namingColumn, type ResourceView, type ViewsDocument } from './document';
  import { itemHref } from './links';
  import { ResourceList } from './list.svelte';
  import ListSection from './ListSection.svelte';
  import { collectionOperations } from './operations';
  import { Live } from './live.svelte';
  import Operations from './Operations.svelte';
  import { idOf } from './value';
  import type { Operation } from './write';

  /** Draws one resource for its whole life: key it by resource. */
  let { document, view }: { document: ViewsDocument; view: ResourceView } = $props();

  const list = untrack(() => new ResourceList(view));
  const live = untrack(
    () => new Live(view.path, { accept: row => list.accept(row), reread: () => list.reread() }),
  );
  onMount(() => (allowed(view.verbs.watch) ? live.start() : undefined));
  const verbs = $derived(collectionOperations(view));

  function hrefOf(row: Row): string | undefined {
    const id = idOf(view, row);
    return id === undefined || !view.verbs.get ? undefined : itemHref(view.resource, id);
  }

  async function open(_: Operation, value: unknown) {
    const id = idOf(view, (value ?? {}) as Row);
    if (id === undefined || !view.verbs.get) await list.reload();
    else await goto(resolve('/[resource]/[id]', { resource: view.resource, id }));
  }
</script>

<svelte:head><title>{view.plural} · orca</title></svelte:head>

<div class="list-screen">
  <PageHeader title={view.plural} description={view.description}>
    {#snippet trailing()}
      <div class="tools">
        {#if verbs.length > 0}
          <Operations {document} {view} {verbs} onapplied={open} />
        {/if}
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
      </div>
    {/snippet}
  </PageHeader>

  {#if view.verbs.list}
    <ListSection
      {document}
      {view}
      {list}
      title={view.plural}
      columns={columnsOf(view)}
      naming={namingColumn(view)}
      {hrefOf}
    />
  {:else}
    <AnswerNotice answer={{ kind: 'forbidden' }} onretry={() => list.reload()} />
  {/if}
</div>

<LiveStatus
  offline={live.offline}
  updated={list.updated}
  news={list.news}
  onshow={() => void list.reload()}
/>

<style>
  .list-screen,
  .tools {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .tools {
    gap: var(--space-3);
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
