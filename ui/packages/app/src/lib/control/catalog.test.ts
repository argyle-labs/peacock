import { describe, expect, it } from 'vitest';
import { buildCatalog, canRun, requiredRole, searchVerbs, type Field } from './catalog';

const body = (schema: object) => ({ content: { 'application/json': { schema } } });

const spec = {
  info: { version: '9.9.9' },
  'x-tagGroups': [{ name: 'Account', tags: ['account'] }],
  components: {
    schemas: {
      Kind: { oneOf: [{ const: 'os_user', description: 'An OS user' }, { const: 'api_key' }] },
    },
  },
  paths: {
    '/api/v1/account.create': {
      post: {
        operationId: 'accountCreate',
        summary: 'account.create',
        description: 'Register an account.',
        tags: ['account'],
        parameters: [{ in: 'query', name: 'dryRun' }],
        requestBody: body({
          type: 'object',
          required: ['kind', 'unitId'],
          properties: {
            kind: { $ref: '#/components/schemas/Kind' },
            unitId: { type: 'string', format: 'uuid' },
            secretRef: { type: 'string' },
            password: { type: ['string', 'null'] },
            roles: { type: 'array', items: { type: 'string' } },
            limits: { type: 'object', additionalProperties: { type: 'integer' } },
            target: {
              anyOf: [
                { type: 'object', properties: { kind: { const: 'host' }, id: { type: 'string' } } },
                {
                  type: 'object',
                  properties: { kind: { const: 'path' }, path: { type: 'string' } },
                },
              ],
            },
          },
        }),
      },
    },
    '/api/v1/account.list': {
      post: {
        operationId: 'accountList',
        summary: 'account.list',
        description: 'List accounts with their state.',
        tags: ['account'],
        'x-orca-role': 'read',
        requestBody: body({
          type: 'object',
          properties: { limit: { type: ['integer', 'null'], minimum: 1 } },
        }),
      },
    },
    '/api/v1/backup.restore': {
      post: {
        operationId: 'backupRestore',
        summary: 'backup.restore',
        tags: ['backup'],
        'x-orca-role': 'super-admin',
        'x-orca-risk': 'high',
        parameters: [{ in: 'query', name: 'dryRun' }],
        requestBody: body({ type: 'object', properties: { id: { type: 'string' } } }),
      },
    },
  },
};

const catalog = buildCatalog(spec);
const verb = (name: string) => {
  const found = catalog.verbs.find(v => v.name === name);
  if (!found) throw new Error(`no ${name}`);
  return found;
};
const field = (verbName: string, prop: string): Field | undefined =>
  verb(verbName).input.find(p => p.name === prop)?.field;

describe('buildCatalog', () => {
  it('reads every operation as a verb with its group and mutation flag', () => {
    expect(catalog.version).toBe('9.9.9');
    expect(catalog.verbs.map(v => v.name)).toEqual([
      'account.create',
      'account.list',
      'backup.restore',
    ]);
    expect(verb('account.create')).toMatchObject({
      group: 'Account',
      noun: 'account',
      mutates: true,
    });
    expect(verb('account.list').mutates).toBe(false);
    expect(verb('backup.restore')).toMatchObject({
      role: 'super-admin',
      risk: 'high',
      group: 'Backup',
    });
  });

  it('turns enums into choices with their descriptions', () => {
    expect(field('account.create', 'kind')).toEqual({
      kind: 'choice',
      options: [
        { value: 'os_user', label: 'os_user', description: 'An OS user' },
        { value: 'api_key', label: 'api_key', description: null },
      ],
    });
  });

  it('turns ids into entity refs and secret refs into secret pickers', () => {
    expect(field('account.create', 'unitId')).toEqual({ kind: 'ref', entity: 'unit' });
    expect(field('account.create', 'secretRef')).toEqual({ kind: 'ref', entity: 'secret' });
  });

  it('masks secret values', () => {
    expect(field('account.create', 'password')).toEqual({
      kind: 'text',
      format: null,
      masked: true,
    });
  });

  it('nests lists, maps and variants', () => {
    expect(field('account.create', 'roles')).toEqual({
      kind: 'list',
      item: { kind: 'text', format: null, masked: false },
    });
    expect(field('account.create', 'limits')).toMatchObject({
      kind: 'map',
      value: { kind: 'number', integer: true },
    });
    const target = field('account.create', 'target');
    expect(target?.kind === 'variants' ? target.variants.map(v => v.label) : []).toEqual([
      'host',
      'path',
    ]);
  });

  it('marks required props and nullable numbers', () => {
    const create = verb('account.create').input;
    expect(create.filter(p => p.required).map(p => p.name)).toEqual(['kind', 'unitId']);
    expect(verb('account.list').input[0]).toMatchObject({
      name: 'limit',
      nullable: true,
      field: { kind: 'number', integer: true, minimum: 1 },
    });
  });

  it('reports operations the universal surface cannot call', () => {
    const odd = buildCatalog({
      paths: {
        '/x/{id}': {
          get: { operationId: 'x', parameters: [{ in: 'path', name: 'id' }] },
          delete: {},
        },
      },
    });
    expect(odd.verbs).toEqual([]);
    expect(odd.unreachable.map(u => u.reason)).toEqual([
      'parameters outside the request body: path:id',
      'DELETE is not a verb method',
    ]);
  });
});

describe('roles', () => {
  it('uses the declared role, and admin for dry-run verbs that declare none', () => {
    expect(requiredRole(verb('account.list'))).toBe('read');
    expect(requiredRole(verb('account.create'))).toBe('admin');
    expect(requiredRole(verb('backup.restore'))).toBe('super-admin');
  });

  it('hides verbs above the held role', () => {
    const runs = (role: string) => catalog.verbs.filter(v => canRun(v, role)).map(v => v.name);
    expect(runs('read')).toEqual(['account.list']);
    expect(runs('admin')).toEqual(['account.create', 'account.list']);
    expect(runs('super-admin')).toHaveLength(3);
    expect(runs('someone')).toEqual([]);
  });
});

describe('searchVerbs', () => {
  it('ranks name matches above description matches', () => {
    expect(searchVerbs(catalog.verbs, 'list').map(v => v.name)).toEqual(['account.list']);
    expect(searchVerbs(catalog.verbs, 'state').map(v => v.name)).toEqual(['account.list']);
    expect(searchVerbs(catalog.verbs, 'account').map(v => v.name)).toEqual([
      'account.create',
      'account.list',
    ]);
    expect(searchVerbs(catalog.verbs, '')).toHaveLength(3);
  });
});
