import type { ResourceView, ViewColumn, ViewsDocument } from '$lib/client/types.gen';

export type {
  ResourceView,
  VerbAccess,
  ViewColumn,
  ViewDetail,
  ViewField,
  ViewRelated,
  ViewsDocument,
} from '$lib/client/types.gen';

export function viewOf(document: ViewsDocument, resource: string): ResourceView | undefined {
  return Object.hasOwn(document.views, resource) ? document.views[resource] : undefined;
}

export function columnsOf(view: ResourceView): ViewColumn[] {
  return view.columns.toSorted((a, b) => a.priority - b.priority);
}

/** The column that names a row: the view's primary field, or else the first one. */
export function namingColumn(view: ResourceView): ViewColumn | undefined {
  const columns = columnsOf(view);
  return columns.find(column => column.key === view.primary) ?? columns[0];
}
