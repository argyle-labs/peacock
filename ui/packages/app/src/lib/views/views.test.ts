import { describe, expect, it } from 'vitest';
import { columnsOf, namingColumn, viewOf } from './document';
import { blueNotebook, library, notebooks } from './fixture';
import { navigation, referenceHref } from './links';
import { formatValue, idOf, nameOf, statusTone, valueAt } from './value';

describe('the views document', () => {
  it('finds only the resources it holds', () => {
    expect(viewOf(library, 'notebooks')?.plural).toBe('Notebooks');
    expect(viewOf(library, 'nothing')).toBeUndefined();
    expect(viewOf(library, 'constructor')).toBeUndefined();
  });

  it('orders columns by priority and names rows by the primary one', () => {
    expect(columnsOf(notebooks).map(column => column.title)).toEqual([
      'Name',
      'State',
      'Shelf',
      'Owner',
      'Lent',
    ]);
    expect(namingColumn(notebooks)?.key).toBe('name');
    expect(namingColumn({ ...notebooks, primary: 'elsewhere' })?.key).toBe('name');
  });

  it('gives the navigation its groups, labels and links', () => {
    expect(
      navigation(library).map(group => [group.title, ...group.items.map(item => item.href)]),
    ).toEqual([
      ['Library', '/notebooks', '/shelves'],
      ['Running it', '/rules-of-the-house'],
    ]);
  });

  it('links a reference only when the caller can open it', () => {
    expect(referenceHref(library, 'shelves', 'a/b')).toBe('/shelves/a%2Fb');
    expect(referenceHref(library, 'readers', 'r1')).toBeUndefined();
    expect(referenceHref(library, 'shelves', null)).toBeUndefined();
    expect(referenceHref(library, undefined, 's1')).toBeUndefined();
  });
});

describe('values', () => {
  it('reads plain and dotted keys, and nothing where there is nothing', () => {
    expect(valueAt(blueNotebook, 'name')).toBe('Blue notebook');
    expect(valueAt(blueNotebook, 'wear.state')).toBe('torn');
    expect(valueAt({}, 'wear.state')).toBeUndefined();
  });

  it('formats by widget', () => {
    expect(formatValue(undefined, 'text')).toBe('—');
    expect(formatValue([], 'list')).toBe('—');
    expect(formatValue(0, 'number')).toBe('0');
    expect(formatValue(false, 'toggle')).toBe('No');
    expect(formatValue('1234', 'secret')).toBe('Hidden');
    expect(formatValue(['a', 2], 'list')).toBe('a, 2');
    expect(formatValue({ a: 1 }, 'object')).toBe('{"a":1}');
    expect(formatValue('2027-01-02T12:00:00Z', 'timestamp')).toContain('2027');
    expect(formatValue('soon', 'timestamp')).toBe('soon');
  });

  it('names and identifies an item', () => {
    expect(nameOf(notebooks, blueNotebook)).toBe('Blue notebook');
    expect(nameOf(notebooks, { id: 'n2' })).toBe('n2');
    expect(nameOf(notebooks, {})).toBe('Notebook');
    expect(nameOf({ ...notebooks, primary: 'wear.state' }, blueNotebook)).toBe('torn');
    expect(idOf({ ...notebooks, key: 'name' }, blueNotebook)).toBe('Blue notebook');
  });

  it('takes a status tone from the severity the document gives it', () => {
    expect(statusTone(notebooks, 'good')).toBe('success');
    expect(statusTone(notebooks, 'torn')).toBe('error');
    expect(statusTone(notebooks, 'unheard of')).toBe('neutral');
  });
});
