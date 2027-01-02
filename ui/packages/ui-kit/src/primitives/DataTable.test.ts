import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import type { DataTableColumn } from '../types';
import Bytes from './Bytes.svelte';
import DataTable from './DataTable.svelte';
import KeyValueList from './KeyValueList.svelte';

interface Book {
  id: string;
  name: string;
  pages: number;
}

const rows: Book[] = [
  { id: '1', name: 'Blue notebook', pages: 80 },
  { id: '2', name: 'Red notebook', pages: 120 },
];

const columns: DataTableColumn<Book>[] = [
  { key: 'name', label: 'Name', rowHeader: true, sortable: true },
  { key: 'pages', label: 'Pages' },
];

const cell = createRawSnippet<[Book, DataTableColumn<Book>]>((row, column) => ({
  render: () => `<span>${row()[column().key as keyof Book]}</span>`,
}));

describe('DataTable', () => {
  it('draws every column with the shared cell and names rows by their header', () => {
    render(DataTable<Book>, { columns, rows, cell, ariaLabel: 'Books' });
    expect(screen.getByRole('rowheader', { name: 'Blue notebook' })).toBeVisible();
    const pages = screen.getByRole('cell', { name: '120' });
    expect(pages).toHaveAttribute('data-label', 'Pages');
  });

  it('sorts from sortable headers only and shows the order', async () => {
    const onsort = vi.fn();
    render(DataTable<Book>, { columns, rows, cell, sort: { key: 'name', dir: 'desc' }, onsort });
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(screen.getByRole('columnheader', { name: 'Pages' })).not.toHaveAttribute('aria-sort');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(onsort).toHaveBeenCalledWith('name');
  });
});

describe('KeyValueList', () => {
  it('draws two items with one label from a shared value snippet', () => {
    const value = createRawSnippet<[{ key: string; label: string }]>(item => ({
      render: () => `<b>${item().key}</b>`,
    }));
    render(KeyValueList<{ key: string; label: string }>, {
      items: [
        { key: 'first', label: 'Size' },
        { key: 'second', label: 'Size' },
      ],
      value,
    });
    expect(screen.getAllByText('Size')).toHaveLength(2);
    expect(screen.getByText('second')).toBeVisible();
  });
});

describe('Bytes', () => {
  it.each([
    [0, '0 byte'],
    [999, '999 byte'],
    [1_500_000, '1.5 MB'],
    [18_000_000_000_000, '18 TB'],
  ])('shows %i as %s', (value, text) => {
    render(Bytes, { value });
    expect(screen.getByText(text)).toBeVisible();
  });
});
