<script lang="ts">
  import type { VerbGroup } from '$lib/control/view';
  import VerbList from './VerbList.svelte';

  export interface ControlView {
    title: string;
    subtitle: string | null;
    query: string;
    count: number;
    groups: VerbGroup[];
    loading: boolean;
    error: string | null;
  }

  let { view, onQuery }: { view: ControlView; onQuery: (query: string) => void } = $props();
</script>

<section class="screen" aria-label={view.title}>
  <header>
    <h1>{view.title}</h1>
    {#if view.subtitle}<p class="subtitle">{view.subtitle}</p>{/if}
  </header>
  <label class="search">
    <span class="label">Search verbs</span>
    <input
      type="search"
      value={view.query}
      autocomplete="off"
      spellcheck="false"
      oninput={e => {
        onQuery(e.currentTarget.value);
      }}
    />
  </label>
  {#if view.error}
    <p class="error" role="alert">{view.error}</p>
  {:else if view.loading}
    <p class="dim">Loading verbs…</p>
  {:else}
    <p class="dim" role="status">{view.count} {view.count === 1 ? 'verb' : 'verbs'}</p>
    <VerbList groups={view.groups} emptyText="No verbs match this search" />
  {/if}
</section>

<style>
  .screen {
    padding: var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: var(--content-max);
  }
  header {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  h1 {
    margin: 0;
    font-size: var(--text-xl);
  }
  .subtitle,
  .dim {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
  .search {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-width: 480px;
  }
  .label {
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }
  input {
    font: inherit;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    color: var(--color-text);
  }
  .error {
    margin: 0;
    color: var(--color-error);
  }
</style>
