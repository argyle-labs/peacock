<script lang="ts" generics="T, C extends DataTableColumn<T> = DataTableColumn<T>">
  import type { Snippet } from 'svelte';
  import type { DataTableColumn, SortOrder } from '../types';
  import Cell from './Cell.svelte';

  /* Rendering paths per column, in precedence order:
     - `row`: a single snippet given the whole row item, rendering all <td>s itself.
     - `cell` (on a column): a per-column snippet given the row item — the
       documented web-only escape hatch for genuinely bespoke cells. Wins over
       `spec` when both are given, the same way Badge's `color` escape hatch
       wins over its `tone` default: the more specific override beats the
       portable default.
     - `spec` (on a column): a portable `CellSpec` rendered by `Cell` — the
       preferred, cross-platform way to describe a column.
     - `cell` (on the table): one snippet given the row item and the column, for
       tables whose columns are only known at run time.
     Except with `row`, each row becomes a card on a narrow screen: the row
     header on top, then one labelled line per column. */
  let {
    columns,
    rows,
    emptyText = 'No items',
    row: rowSnippet,
    cell: cellSnippet,
    loading = false,
    rowKey,
    ariaLabel,
    sort = null,
    onsort,
  }: {
    columns: C[];
    rows: T[];
    emptyText?: string;
    row?: Snippet<[T]>;
    cell?: Snippet<[T, C]>;
    loading?: boolean;
    /** Stable, unique identity per row; without it rows are keyed by index. */
    rowKey?: (item: T) => string | number;
    ariaLabel?: string;
    sort?: SortOrder | null;
    /** Called with the key of a `sortable` column when its header is activated. */
    onsort?: (key: string) => void;
  } = $props();

  const directions = { asc: 'ascending', desc: 'descending' } as const;
  const arrows = { asc: '↑', desc: '↓', none: '↕' } as const;
  const keyOf = (col: C) => col.key ?? col.label;
  const sorted = (col: C) => (sort?.key === keyOf(col) ? sort.dir : undefined);
</script>

{#snippet value(item: T, col: C)}
  {#if col.cell}
    {@render col.cell(item)}
  {:else if col.spec}
    <Cell spec={col.spec} row={item} />
  {:else}
    {@render cellSnippet?.(item, col)}
  {/if}
{/snippet}

<div class="table-frame" class:cards={!rowSnippet}>
  <table class="data-table" aria-label={ariaLabel} aria-busy={loading}>
    <thead>
      <tr>
        {#each columns as col (keyOf(col))}
          {@const dir = sorted(col)}
          <th
            scope="col"
            class:sortable={col.sortable}
            class:end={col.align === 'end'}
            style={col.width ? `width:${col.width}` : ''}
            aria-sort={dir && directions[dir]}
          >
            {#if col.sortable}
              <button
                type="button"
                class="sort"
                onclick={() => {
                  onsort?.(keyOf(col));
                }}
              >
                {col.label}
                <span aria-hidden="true">{arrows[dir ?? 'none']}</span>
              </button>
            {:else}{col.label}{/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#if loading}
        <tr><td colspan={columns.length} class="empty">Loading…</td></tr>
      {:else}
        {#each rows as item, i (rowKey ? rowKey(item) : i)}
          <tr>
            {#if rowSnippet}
              {@render rowSnippet(item)}
            {:else}
              {#each columns as col (keyOf(col))}
                {#if col.rowHeader}
                  <th scope="row"><div class="cell-value">{@render value(item, col)}</div></th>
                {:else}
                  <td data-label={col.label} class:end={col.align === 'end'}>
                    <div class="cell-value">{@render value(item, col)}</div>
                  </td>
                {/if}
              {/each}
            {/if}
          </tr>
        {:else}
          <tr><td colspan={columns.length} class="empty">{emptyText}</td></tr>
        {/each}
      {/if}
    </tbody>
  </table>
</div>

<style>
  .table-frame {
    min-width: 0;
    overflow-x: auto;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
  }
  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-sm);
  }
  .data-table th,
  .data-table td {
    padding: var(--space-2) var(--space-4);
    border-bottom: 1px solid var(--color-border);
    text-align: left;
    vertical-align: middle;
  }
  .data-table thead th {
    color: var(--color-text-dim);
    font-weight: var(--weight-semibold);
    font-size: var(--text-xs);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }
  /* Only a word wider than this breaks; every other one sets its column's width. */
  .cell-value {
    max-width: 20rem;
    overflow-wrap: break-word;
  }
  .data-table tbody th {
    font-weight: var(--weight-semibold);
  }
  .data-table tbody tr:last-child > :global(*) {
    border-bottom: none;
  }
  .sort {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: var(--tap-min);
    min-height: var(--tap-min);
    padding: 0;
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
  }
  .sort:hover {
    color: var(--color-text);
  }
  .data-table .empty {
    color: var(--color-text-dim);
    text-align: center;
    padding: var(--space-6);
  }

  @media (min-width: 768px) {
    .data-table .end {
      text-align: right;
    }
  }

  @media (max-width: 767px) {
    .cards {
      overflow: visible;
      background: none;
      border: none;
    }
    .cards :is(.data-table, th, td) {
      display: block;
    }
    .cards thead tr {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding-bottom: var(--space-3);
    }
    .cards thead tr:not(:has(.sortable)),
    .cards thead th:not(.sortable) {
      display: none;
    }
    .cards thead th {
      padding: 0;
      border: none;
    }
    .cards .sort {
      padding: 0 var(--space-3);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }
    .cards [aria-sort] .sort {
      border-color: var(--color-accent);
      color: var(--color-text);
    }
    .cards tbody {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
    .cards tbody tr {
      display: flex;
      flex-direction: column;
      padding: var(--space-3) var(--space-4);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .cards tbody th {
      order: -1;
      padding: 0;
      border: none;
      font-size: var(--text-base);
    }
    .cards .cell-value {
      min-width: 0;
      max-width: none;
    }
    .cards tbody td[data-label] {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      gap: var(--space-3);
      align-items: baseline;
      padding: var(--space-1) 0;
      border: none;
    }
    .cards tbody td[data-label]::before {
      content: attr(data-label);
      color: var(--color-text-dim);
    }
  }
</style>
