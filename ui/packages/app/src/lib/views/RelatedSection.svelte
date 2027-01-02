<script lang="ts">
  import { Card, Spinner, type Row } from '@peacock/ui-kit';
  import { onMount, untrack } from 'svelte';
  import AnswerNotice from './AnswerNotice.svelte';
  import type { ResourceView, ViewRelated, ViewsDocument } from './document';
  import { ResourceList } from './list.svelte';
  import ListSection from './ListSection.svelte';
  import { read, type Answer } from './read';
  import ViewDetails from './ViewDetails.svelte';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    related: ViewRelated;
    id: string;
  }
  let { document, view, related, id }: Props = $props();

  // The status a view declares is its own item's, not that of what belongs to it.
  const plain = $derived({ ...view, status: null });
  const columns = $derived(related.columns.toSorted((a, b) => a.priority - b.priority));
  const list = untrack(() => new ResourceList(view, related.path, id));
  let answer = $state.raw<Answer<Row> | null>(null);

  async function load() {
    if (!related.many) answer = await read<Row>(related.path, { path: { id } });
  }
  onMount(load);
</script>

<Card title={related.title} headingLevel={2}>
  {#if related.many}
    <div class="related">
      <ListSection {document} view={plain} {list} title={related.title} {columns} />
    </div>
  {:else if !answer}
    <Spinner size={24} />
  {:else if answer.kind !== 'ok'}
    <AnswerNotice {answer} onretry={load} />
  {:else}
    {#each related.sections as section (section.name)}
      <ViewDetails {document} view={plain} fields={section.fields} from={answer.data} />
    {/each}
  {/if}
</Card>

<style>
  .related {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
</style>
