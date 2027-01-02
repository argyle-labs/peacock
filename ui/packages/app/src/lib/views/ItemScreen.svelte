<script lang="ts">
  import { Card, Link, PageHeader, Spinner, type Row } from '@peacock/ui-kit';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { allowed } from './access';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ResourceView, ViewsDocument } from './document';
  import { resourceHref } from './links';
  import { itemOperations } from './operations';
  import Operations from './Operations.svelte';
  import { read, type Answer } from './read';
  import RelatedSection from './RelatedSection.svelte';
  import { nameOf } from './value';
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

  async function load() {
    if (!view.verbs.get) answer = { kind: 'forbidden' };
    else if (id === undefined) answer = await read<Row>(view.path);
    else answer = await read<Row>(`${view.path}/{id}`, { path: { id } });
  }

  onMount(load);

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
      {#if operations}<Operations {document} {view} {...operations} onapplied={refresh} />{/if}
    {/snippet}
  </PageHeader>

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

<style>
  .item-screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
</style>
