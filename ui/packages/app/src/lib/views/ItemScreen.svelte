<script lang="ts">
  import { Card, Link, LiveStatus, Notice, PageHeader, Spinner, type Row } from '@peacock/ui-kit';
  import { onMount, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { allowed } from './access';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ResourceView, ViewsDocument } from './document';
  import { resourceHref } from './links';
  import { Live } from './live.svelte';
  import { newsOf, sameRow, type News } from './news';
  import { itemOperations } from './operations';
  import Operations from './Operations.svelte';
  import { read, type Answer } from './read';
  import RelatedSection from './RelatedSection.svelte';
  import { idOf, nameOf } from './value';
  import ViewDetails from './ViewDetails.svelte';
  import type { Operation } from './write';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    /** Absent for a singleton, whose collection path is the item. */
    id?: string;
  }
  /** Draws one item for its whole life: key it by resource and id. */
  let { document, view, id }: Props = $props();

  let answer = $state.raw<Answer<Row> | null>(null);

  const title = $derived.by(() => {
    if (id === undefined) return view.plural;
    return answer?.kind === 'ok' ? nameOf(view, answer.data) : id;
  });

  /** The item has been deleted; what was read of it stays on the page. */
  let gone = $state(false);
  /** A change could not be read. */
  let updated = $state(false);
  let news = $state.raw<News | null>(null);

  function get(): Promise<Answer<Row>> {
    if (id === undefined) return read<Row>(view.path);
    return read<Row>(`${view.path}/{id}`, { path: { id } });
  }

  async function load() {
    answer = view.verbs.get ? await get() : { kind: 'forbidden' };
    gone = updated = false;
  }

  async function reread() {
    if (answer?.kind !== 'ok') return;
    const before = answer.data;
    const next = await get();
    gone = next.kind === 'missing';
    updated = next.kind === 'failed';
    if (next.kind === 'forbidden') answer = next;
    if (next.kind !== 'ok') return;
    answer = next;
    news = newsOf(view, [before], [next.data]) ?? news;
  }

  /** Every row of the list comes by here; only this item's own, once it differs, is read again. */
  function accept(row: Row): boolean {
    if (answer?.kind !== 'ok') return false;
    return idOf(view, row) !== id || sameRow(row, answer.data);
  }

  const live = untrack(() => new Live(view.path, { accept, reread }));

  onMount(() => {
    void load();
    return allowed(view.verbs.watch) ? live.start() : undefined;
  });

  const operations = $derived(
    answer?.kind === 'ok' ? itemOperations(view, answer.data, id) : undefined,
  );
  const related = $derived(id === undefined ? [] : view.related.filter(one => allowed(one.access)));

  async function refresh(operation: Operation) {
    if (operation.destructive)
      await goto(resolve('/[resource]', { resource: view.resource }), { replaceState: true });
    else await load();
  }
</script>

<svelte:head><title>{title} · orca</title></svelte:head>

<div class="item-screen">
  {#if id !== undefined}
    <div><Link href={resourceHref(view.resource)}>{view.plural}</Link></div>
  {/if}
  <PageHeader {title} description={view.description}>
    {#snippet trailing()}
      {#if operations && answer?.kind === 'ok'}
        <Operations
          {document}
          {view}
          verbs={gone ? [] : operations.verbs}
          actions={gone ? [] : operations.actions}
          latest={answer.data}
          {gone}
          onapplied={refresh}
        />
      {/if}
    {/snippet}
  </PageHeader>

  <div role="status">
    {#if gone}<Notice tone="warning" title="{title} was deleted" />{/if}
  </div>

  {#if !answer}
    <Spinner size={24} />
  {:else if answer.kind !== 'ok'}
    <AnswerNotice {answer} onretry={load} />
  {:else}
    {#each view.sections as section (section.name)}
      <Card title={section.title} headingLevel={2}>
        <ViewDetails
          {document}
          {view}
          fields={section.fields}
          from={answer.data}
          heading={section.title}
        />
      </Card>
    {/each}
    {#if id !== undefined}
      {#each related as one (one.name)}
        <RelatedSection {document} {view} related={one} {id} />
      {/each}
    {/if}
  {/if}
</div>

<LiveStatus offline={live.offline} {updated} {news} onshow={() => void load()} />

<style>
  .item-screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
</style>
