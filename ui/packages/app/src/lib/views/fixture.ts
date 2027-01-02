import type { ResourceView, ViewField, ViewsDocument } from './document';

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
  columns: [{ key: 'id', title: 'ID', widget: 'text', priority: 0, sortable: false }],
  sections: [],
  verbs: { list: { role: 'any' }, get: { role: 'any' } },
  actions: [],
  related: [],
  ...over,
});

const field = (key: string, title: string, over: Partial<ViewField> = {}): ViewField => ({
  key,
  title,
  widget: 'text',
  required: false,
  constraints: {},
  ...over,
});

const name = field('name', 'Name', { required: true, constraints: { maxLength: 20 } });
const shelf = field('shelfId', 'Shelf', { reference: 'shelves' });

export const notebooks = view({
  resource: 'notebooks',
  label: 'Notebook',
  plural: 'Notebooks',
  description: 'Every notebook in the library.',
  primary: 'name',
  columns: [
    {
      key: 'shelfId',
      title: 'Shelf',
      widget: 'text',
      priority: 2,
      sortable: false,
      reference: 'shelves',
    },
    { key: 'wear.state', title: 'State', widget: 'select', priority: 1, sortable: false },
    { key: 'name', title: 'Name', widget: 'text', priority: 0, sortable: true },
    {
      key: 'ownerId',
      title: 'Owner',
      widget: 'text',
      priority: 3,
      sortable: false,
      reference: 'readers',
    },
    { key: 'lent', title: 'Lent', widget: 'toggle', priority: 4, sortable: false },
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
    {
      name: 'size',
      title: 'Size',
      fields: [{ key: 'scan.sizeBytes', title: 'Size', widget: 'bytes' }],
    },
  ],
  status: { field: 'wear.state', severities: { good: 'ok', torn: 'critical' } },
  verbs: {
    list: { role: 'any' },
    get: { role: 'any' },
    create: { role: 'user' },
    patch: { role: 'user' },
    delete: { role: 'admin' },
  },
  forms: {
    create: [
      name,
      shelf,
      field('pages', 'Pages', { widget: 'number', constraints: { minimum: 1, format: 'uint32' } }),
      field('wear', 'Wear', {
        widget: 'object',
        fields: [
          field('state', 'State', {
            widget: 'select',
            constraints: { options: ['good', 'torn'] },
          }),
        ],
      }),
      field('loans', 'Loans', {
        widget: 'list',
        fields: [field('to', 'To', { required: true })],
      }),
      field('tags', 'Tags', { widget: 'list', item: 'text' }),
      field('notes', 'Notes', { widget: 'object' }),
    ],
    patch: [name, shelf, field('tags', 'Tags', { widget: 'list', item: 'text' })],
  },
  actions: [
    {
      name: 'lend',
      title: 'Lend',
      path: '/v1/notebooks/{id}/lend',
      access: { role: 'user', stepUp: true },
      plannable: true,
      form: [field('to', 'To', { required: true })],
    },
    {
      name: 'burn',
      title: 'Burn',
      path: '/v1/notebooks/{id}/burn',
      access: { role: 'super-admin' },
      plannable: false,
      form: [],
    },
  ],
  related: [
    {
      name: 'readings',
      title: 'Readings',
      path: '/v1/notebooks/{id}/readings',
      access: { role: 'any' },
      many: true,
      columns: [{ key: 'reader', title: 'Reader', widget: 'text', priority: 0, sortable: false }],
      sections: [],
    },
  ],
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
  scan: { sizeBytes: 1_500_000 },
};
