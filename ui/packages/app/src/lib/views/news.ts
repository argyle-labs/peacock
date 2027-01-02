import type { Row } from '@peacock/ui-kit';
import { columnsOf, type ResourceView } from './document';
import { idOf, nameOf, valueAt } from './value';

/** What a change did, for a screen reader. */
export interface News {
  text: string;
}

export const sameRow = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Says which rows came, went or changed in a way the columns show. Timestamps
 * tick on their own, so they are not news. */
export function newsOf(view: ResourceView, before: Row[], after: Row[]): News | null {
  const told = columnsOf(view).filter(column => column.widget !== 'timestamp');
  const shown = (row: Row) => told.map(column => valueAt(row, column.key));
  const was = new Map(before.map(row => [idOf(view, row), row]));
  const is = new Set(after.map(row => idOf(view, row)));
  const added = after.filter(row => !was.has(idOf(view, row)));
  const changed = after.filter(row => {
    const old = was.get(idOf(view, row));
    return old && !sameRow(shown(old), shown(row));
  });
  const removed = before.filter(row => !is.has(idOf(view, row)));
  const count = (rows: Row[], verb: string) => {
    const [only] = rows;
    if (!only) return [];
    return [`${rows.length === 1 ? nameOf(view, only) : rows.length} ${verb}`];
  };
  const text = [
    ...count(added, 'added'),
    ...count(changed, 'changed'),
    ...count(removed, 'removed'),
  ];
  return text.length > 0 ? { text: text.join(', ') } : null;
}
