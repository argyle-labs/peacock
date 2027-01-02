import { describe, expect, it, vi } from 'vitest';
import { blueNotebook, notebooks } from './fixture';
import { bodyOf, problemsIn, refusedField, startingValues } from './form';
import { collectionOperations, itemOperations } from './operations';

import type { Operation } from './write';

vi.mock('./access', () => ({ allowed: () => true }));

const only = (operations: Operation[], key: string) => {
  const found = operations.find(operation => operation.key === key);
  if (!found) throw new Error(`no ${key}`);
  return found;
};
const create = only(collectionOperations(notebooks), 'create');
const edit = only(itemOperations(notebooks, blueNotebook, 'n 1').verbs, 'edit');

describe('a form', () => {
  it('sends only what was filled in', () => {
    const values = { ...startingValues(create.fields), name: 'Red', tags: ['a', ''] };
    expect(bodyOf(create, values)).toEqual({ name: 'Red', tags: ['a'] });
  });

  it('sends nested values and JSON as they are meant', () => {
    const values = {
      ...startingValues(create.fields),
      name: 'Red',
      wear: { state: 'good' },
      loans: [{ to: 'Ada' }],
      notes: '{"ink": 2}',
    };
    expect(bodyOf(create, values)).toEqual({
      name: 'Red',
      wear: { state: 'good' },
      loans: [{ to: 'Ada' }],
      notes: { ink: 2 },
    });
  });

  it('patches only what changed, and says what was emptied', () => {
    const values = startingValues(edit.fields, blueNotebook);
    expect(bodyOf(edit, values)).toEqual({});
    expect(bodyOf(edit, { ...values, name: 'Red' })).toEqual({ name: 'Red' });
    expect(bodyOf(edit, { ...values, shelfId: null, tags: [] })).toEqual({
      shelfId: null,
      tags: [],
    });
  });

  it('keeps what an item holds that the form does not show', () => {
    const upsert: Operation = { ...create, method: 'PUT', from: {} };
    const values = startingValues(upsert.fields, {
      name: 'Blue',
      loans: [{ to: 'Ada', since: 'May' }],
    });
    expect(bodyOf(upsert, values)).toEqual({ name: 'Blue', loans: [{ since: 'May', to: 'Ada' }] });
  });

  it('checks every field, however deep', () => {
    const values = {
      ...startingValues(create.fields),
      name: 'x'.repeat(21),
      pages: 0,
      loans: [{ to: 'Ada' }, { to: '' }],
      notes: '{',
    };
    expect(problemsIn(create.fields, values)).toEqual({
      name: 'Use at most 20 characters.',
      pages: 'Use 1 or more.',
      'loans.1.to': 'Required.',
      notes: 'This is not JSON.',
    });
    expect(problemsIn(create.fields, { ...values, pages: 1.5 })).toMatchObject({
      pages: 'Use a whole number.',
    });
  });

  it('finds the field a refusal names, and only one it has', () => {
    const at = (said: string) =>
      refusedField(create.fields, `invalid args for notebooks.create: ${said}`);
    expect(at('loans[1].to: no such reader')).toEqual({ 'loans.1.to': 'no such reader' });
    expect(at('missing field `name`')).toEqual({ name: 'Required.' });
    expect(at('colour: not a colour')).toEqual({});
    expect(at('unknown field(s) `nme`')).toEqual({});
  });
});
