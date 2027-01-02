import type { ResourceView, ViewsDocument } from './document';

/** A made-up library, in the shape of orca's views document. */
const view = (over: Partial<ResourceView> & Pick<ResourceView, 'resource'>): ResourceView => ({
  version: 1,
  path: `/v1/${over.resource}`,
  label: 'Thing',
  plural: 'Things',
  nav: true,
  group: 'overview',
  order: 1,
  singleton: false,
  primary: 'id',
  columns: [{ key: 'id', title: 'ID', widget: 'text', priority: 0 }],
  sections: [],
  verbs: { list: { role: 'any' }, get: { role: 'any' } },
  actions: [],
  related: [],
  ...over,
});

export const notebooks = view({
  resource: 'notebooks',
  label: 'Notebook',
  plural: 'Notebooks',
  description: 'Every notebook in the library.',
  primary: 'name',
  columns: [
    { key: 'shelfId', title: 'Shelf', widget: 'text', priority: 2, reference: 'shelves' },
    { key: 'wear.state', title: 'State', widget: 'select', priority: 1 },
    { key: 'name', title: 'Name', widget: 'text', priority: 0 },
    { key: 'ownerId', title: 'Owner', widget: 'text', priority: 3, reference: 'readers' },
    { key: 'lent', title: 'Lent', widget: 'toggle', priority: 4 },
  ],
  sections: [
    {
      name: 'summary',
      title: 'Summary',
      fields: [
        { key: 'name', title: 'Name', widget: 'text' },
        {
          key: 'wear',
          title: 'Wear',
          widget: 'object',
          fields: [{ key: 'state', title: 'State', widget: 'select' }],
        },
        {
          key: 'loans',
          title: 'Loans',
          widget: 'list',
          fields: [{ key: 'to', title: 'To', widget: 'text' }],
        },
        { key: 'tags', title: 'Tags', widget: 'list' },
        { key: 'pin', title: 'Pin', widget: 'secret' },
      ],
    },
  ],
  status: { field: 'wear.state', severities: { good: 'ok', torn: 'critical' } },
});

export const library: ViewsDocument = {
  version: 1,
  nav: [
    { name: 'storage', title: 'Library', resources: ['notebooks', 'shelves'] },
    { name: 'operations', title: 'Running it', resources: ['rules-of-the-house'] },
  ],
  views: {
    notebooks,
    shelves: view({ resource: 'shelves', label: 'Shelf', plural: 'Shelves', icon: 'storage' }),
    'rules-of-the-house': view({
      resource: 'rules-of-the-house',
      label: 'House Rules',
      plural: 'House Rules',
      singleton: true,
      verbs: { get: { role: 'any' } },
      sections: [
        {
          name: 'summary',
          title: 'Summary',
          fields: [{ key: 'quiet', title: 'Quiet', widget: 'toggle' }],
        },
      ],
    }),
  },
};

export const blueNotebook = {
  id: 'n 1',
  name: 'Blue notebook',
  shelfId: 's1',
  ownerId: 'r1',
  lent: false,
  wear: { state: 'torn' },
  loans: [{ to: 'Ada' }, { to: 'Grace' }],
  tags: ['lined', 'A5'],
  pin: '1234',
};
