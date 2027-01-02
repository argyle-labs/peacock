<script lang="ts">
  import { ActionMenu, Button } from '@peacock/ui-kit';
  import type { ResourceView, ViewsDocument } from './document';
  import OperationFlow from './OperationFlow.svelte';
  import type { Operation } from './write';

  interface Props {
    document: ViewsDocument;
    view: ResourceView;
    /** Shown as a button each, by the first word of their title. */
    verbs: Operation[];
    actions?: Operation[];
    /** Runs once a write has been applied. */
    onapplied: (operation: Operation, value: unknown) => void | Promise<void>;
  }
  let { document, view, verbs, actions = [], onapplied }: Props = $props();

  let running = $state.raw<Operation | null>(null);

  const shortTitles: Partial<Record<string, string>> = { edit: 'Edit', delete: 'Delete' };
</script>

<div class="operations">
  {#each verbs as verb (verb.key)}
    <Button variant={verb.destructive ? 'danger' : 'secondary'} onclick={() => (running = verb)}
      >{shortTitles[verb.key] ?? verb.title}</Button
    >
  {/each}
  {#if actions.length > 0}
    <ActionMenu
      label="Actions"
      actions={actions.map(action => ({ key: action.key, label: action.title }))}
      onselect={key => (running = actions.find(action => action.key === key) ?? null)}
    />
  {/if}
</div>

{#if running}
  <OperationFlow
    {document}
    {view}
    operation={running}
    {onapplied}
    onclose={() => (running = null)}
  />
{/if}

<style>
  .operations {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  @media (min-width: 768px) {
    .operations {
      justify-content: flex-end;
    }
  }
</style>
