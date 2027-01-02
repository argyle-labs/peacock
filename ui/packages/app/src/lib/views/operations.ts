import type { Row } from '@peacock/ui-kit';
import { allowed } from './access';
import type { ResourceView } from './document';
import { nameOf } from './value';
import type { Operation } from './write';

const permitted = (operations: Operation[]) =>
  operations.filter(operation => allowed(operation.access));

/** What a caller can do to the collection: make a new item. */
export function collectionOperations(view: ResourceView): Operation[] {
  const { create, upsert } = view.verbs;
  const make = { url: view.path, sends: 'values', plannable: true, destructive: false } as const;
  return permitted([
    ...(create
      ? [
          {
            ...make,
            key: 'create',
            title: `New ${view.label}`,
            method: 'POST' as const,
            access: create,
            fields: view.forms?.create ?? [],
          },
        ]
      : []),
    ...(upsert && !view.singleton
      ? [
          {
            ...make,
            key: 'upsert',
            title: `Set ${view.label}`,
            method: 'PUT' as const,
            access: upsert,
            fields: view.forms?.upsert ?? [],
          },
        ]
      : []),
  ]);
}

/** What a caller can do to one item; a singleton has no `id`. */
export function itemOperations(view: ResourceView, item: Row, id: string | undefined) {
  const { patch, upsert, delete: remove } = view.verbs;
  const name = nameOf(view, item);
  const url = id === undefined ? view.path : `${view.path}/{id}`;
  const edit = {
    key: 'edit',
    title: `Edit ${name}`,
    from: item,
    plannable: true,
    destructive: false,
  };
  const verbs: Operation[] = [];
  if (patch)
    verbs.push({
      ...edit,
      method: 'PATCH',
      url,
      id,
      access: patch,
      fields: view.forms?.patch ?? [],
      sends: 'changes',
    });
  else if (upsert)
    verbs.push({
      ...edit,
      method: 'PUT',
      url: view.path,
      access: upsert,
      fields: view.forms?.upsert ?? [],
      sends: 'values',
    });
  if (remove)
    verbs.push({
      key: 'delete',
      title: `Delete ${name}`,
      method: 'DELETE',
      url,
      id,
      access: remove,
      fields: [],
      sends: 'values',
      plannable: true,
      destructive: true,
    });
  const actions = view.actions.map((action): Operation => ({
    key: action.name,
    title: action.title,
    description: action.description,
    method: 'POST',
    url: action.path,
    id,
    access: action.access,
    fields: action.form,
    sends: 'values',
    plannable: action.plannable,
    destructive: false,
  }));
  return { verbs: permitted(verbs), actions: permitted(actions) };
}
