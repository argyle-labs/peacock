<script lang="ts">
  import { Card, Link, PageHeader, Spinner, type Row } from '@peacock/ui-kit';
  import { onMount } from 'svelte';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ResourceView, ViewsDocument } from './document';
  import { resourceHref } from './links';
  import { read, type Answer } from './read';
  import { nameOf } from './value';
  import ViewDetails from './ViewDetails.svelte';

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
</script>

<svelte:head><title>{title} · orca</title></svelte:head>

<div class="item-screen">
  {#if id !== undefined}
    <div><Link href={resourceHref(view.resource)}>{view.plural}</Link></div>
  {/if}
  <PageHeader {title} description={view.description} />

  {#if !answer}
    <Spinner size={24} />
  {:else if answer.kind !== 'ok'}
    <AnswerNotice {answer} onretry={load} />
  {:else}
    {#each view.sections as section (section.name)}
      <Card title={section.title} headingLevel={2}>
        <ViewDetails {document} {view} fields={section.fields} from={answer.data} />
      </Card>
    {/each}
  {/if}
</div>

<style>
  .item-screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
</style>
