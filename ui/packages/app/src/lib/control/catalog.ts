export type Role = 'any' | 'read' | 'admin' | 'super-admin';
export type Risk = 'low' | 'medium' | 'high';
export type Method = 'get' | 'post';

export interface Choice {
  value: string | number | boolean;
  label: string;
  description: string | null;
}

export interface Prop {
  name: string;
  label: string;
  required: boolean;
  nullable: boolean;
  description: string | null;
  defaultValue: unknown;
  field: Field;
}

export interface Variant {
  label: string;
  field: Field;
}

export type Field =
  | { kind: 'text'; format: string | null; masked: boolean }
  | { kind: 'number'; integer: boolean; minimum: number | null; maximum: number | null }
  | { kind: 'boolean' }
  | { kind: 'choice'; options: Choice[] }
  | { kind: 'ref'; entity: string }
  | { kind: 'list'; item: Field }
  | { kind: 'record'; props: Prop[] }
  | { kind: 'map'; value: Field }
  | { kind: 'variants'; variants: Variant[] }
  | { kind: 'json' };

export interface Verb {
  name: string;
  operationId: string;
  path: string;
  method: Method;
  noun: string;
  tag: string;
  group: string;
  description: string;
  mutates: boolean;
  role: Role | null;
  risk: Risk | null;
  input: Prop[];
}

export interface Unreachable {
  operationId: string;
  path: string;
  method: string;
  reason: string;
}

export interface Catalog {
  version: string;
  verbs: Verb[];
  unreachable: Unreachable[];
}

type JsonObject = Readonly<Record<string, unknown>>;

const ROLES: readonly Role[] = ['any', 'read', 'admin', 'super-admin'];
const RISKS: readonly Risk[] = ['low', 'medium', 'high'];
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const MAX_DEPTH = 8;
const MASKED_NAME = /password|secret|token|apikey|credential|credvalue/i;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objectAt(o: JsonObject, key: string): JsonObject | null {
  const v = o[key];
  return isObject(v) ? v : null;
}

function stringAt(o: JsonObject, key: string): string | null {
  const v = o[key];
  return typeof v === 'string' ? v : null;
}

function numberAt(o: JsonObject, key: string): number | null {
  const v = o[key];
  return typeof v === 'number' ? v : null;
}

function listAt(o: JsonObject, key: string): unknown[] {
  const v = o[key];
  return Array.isArray(v) ? v : [];
}

function oneOf<T extends string>(allowed: readonly T[], value: string | null): T | null {
  return allowed.find(a => a === value) ?? null;
}

export function humanize(name: string): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function refTail(name: string): string | null {
  const match = /([A-Z][a-z0-9]*|^[a-z0-9]+)Id$/.exec(name);
  return match?.[1]?.toLowerCase() ?? null;
}

class SchemaReader {
  private readonly schemas: JsonObject;

  constructor(schemas: JsonObject) {
    this.schemas = schemas;
  }

  resolve(schema: JsonObject): JsonObject {
    let current = schema;
    for (let hops = 0; hops < MAX_DEPTH; hops++) {
      const ref = stringAt(current, '$ref');
      if (!ref) return current;
      const target = objectAt(this.schemas, ref.split('/').pop() ?? '');
      if (!target) return current;
      current = target;
    }
    return current;
  }

  props(schema: JsonObject, noun: string, depth: number): Prop[] {
    const resolved = this.merged(schema);
    const properties = objectAt(resolved, 'properties') ?? {};
    const required = new Set(
      listAt(resolved, 'required').filter((r): r is string => typeof r === 'string'),
    );
    return Object.entries(properties)
      .filter((entry): entry is [string, JsonObject] => isObject(entry[1]))
      .map(([name, raw]) => {
        const s = this.resolve(raw);
        return {
          name,
          label: humanize(name),
          required: required.has(name),
          nullable: this.nullable(s),
          description: stringAt(raw, 'description') ?? stringAt(s, 'description'),
          defaultValue: raw['default'] ?? s['default'],
          field: this.field(raw, { name, noun }, depth + 1),
        };
      });
  }

  private merged(schema: JsonObject): JsonObject {
    const s = this.resolve(schema);
    const parts = listAt(s, 'allOf').filter(isObject);
    if (parts.length === 0) return s;
    const properties: Record<string, unknown> = { ...(objectAt(s, 'properties') ?? {}) };
    const required: unknown[] = [...listAt(s, 'required')];
    for (const part of parts) {
      const p = this.merged(part);
      Object.assign(properties, objectAt(p, 'properties') ?? {});
      required.push(...listAt(p, 'required'));
    }
    return { ...s, properties, required };
  }

  private nullable(schema: JsonObject): boolean {
    const type = schema['type'];
    if (Array.isArray(type) && type.includes('null')) return true;
    return [...listAt(schema, 'anyOf'), ...listAt(schema, 'oneOf')].some(
      v => isObject(v) && v['type'] === 'null',
    );
  }

  private nonNull(options: unknown[]): JsonObject[] {
    return options.filter(isObject).filter(v => v['type'] !== 'null');
  }

  field(raw: JsonObject, at: { name: string; noun: string }, depth: number): Field {
    if (depth > MAX_DEPTH) return { kind: 'json' };
    const s = this.resolve(raw);
    const ref = stringAt(raw, 'x-orca-ref') ?? stringAt(s, 'x-orca-ref');
    if (ref) return { kind: 'ref', entity: ref };

    const allOf = listAt(s, 'allOf').filter(isObject);
    if (allOf.length === 1 && allOf[0] && !objectAt(s, 'properties')) {
      return this.field(allOf[0], at, depth + 1);
    }

    const alternatives = this.nonNull([...listAt(s, 'anyOf'), ...listAt(s, 'oneOf')]);
    if (alternatives.length === 1 && alternatives[0]) {
      return this.field(alternatives[0], at, depth + 1);
    }
    if (alternatives.length > 1) return this.alternatives(alternatives, at, depth);

    const choices = listAt(s, 'enum');
    if (choices.length > 0) return { kind: 'choice', options: choices.flatMap(choiceOf) };
    if ('const' in s) return { kind: 'choice', options: choiceOf(s['const']) };

    const type = this.baseType(s);
    switch (type) {
      case 'string':
        return this.text(s, at);
      case 'integer':
      case 'number':
        return {
          kind: 'number',
          integer: type === 'integer',
          minimum: numberAt(s, 'minimum'),
          maximum: numberAt(s, 'maximum'),
        };
      case 'boolean':
        return { kind: 'boolean' };
      case 'array': {
        const items = objectAt(s, 'items');
        return { kind: 'list', item: items ? this.field(items, at, depth + 1) : { kind: 'json' } };
      }
      case 'object':
        return this.object(s, at, depth);
      default:
        return objectAt(s, 'properties') || allOf.length > 0
          ? this.object(s, at, depth)
          : { kind: 'json' };
    }
  }

  private baseType(s: JsonObject): string | null {
    const type = s['type'];
    if (typeof type === 'string') return type;
    if (Array.isArray(type)) {
      const concrete = type.filter(t => t !== 'null');
      return concrete.length === 1 && typeof concrete[0] === 'string' ? concrete[0] : null;
    }
    return null;
  }

  private text(s: JsonObject, at: { name: string; noun: string }): Field {
    const format = stringAt(s, 'format');
    if (format === 'uuid') {
      if (at.name === 'id') return { kind: 'ref', entity: at.noun };
      if (at.name === 'host') return { kind: 'ref', entity: 'system' };
      const tail = refTail(at.name);
      if (tail) return { kind: 'ref', entity: tail };
    }
    if (at.name === 'secretRef') return { kind: 'ref', entity: 'secret' };
    const masked =
      s['writeOnly'] === true || s['x-orca-secret'] === true || MASKED_NAME.test(at.name);
    return { kind: 'text', format, masked };
  }

  private object(s: JsonObject, at: { name: string; noun: string }, depth: number): Field {
    const merged = this.merged(s);
    if (objectAt(merged, 'properties')) {
      return { kind: 'record', props: this.props(merged, at.noun, depth) };
    }
    const additional = objectAt(merged, 'additionalProperties');
    if (additional) return { kind: 'map', value: this.field(additional, at, depth + 1) };
    return { kind: 'json' };
  }

  private alternatives(
    options: JsonObject[],
    at: { name: string; noun: string },
    depth: number,
  ): Field {
    const resolved = options.map(o => this.resolve(o));
    if (resolved.every(o => 'const' in o)) {
      return {
        kind: 'choice',
        options: resolved.flatMap(o =>
          choiceOf(o['const']).map(c => ({ ...c, description: stringAt(o, 'description') })),
        ),
      };
    }
    return {
      kind: 'variants',
      variants: resolved.map((o, i) => ({
        label: this.variantLabel(o) ?? `Option ${String(i + 1)}`,
        field: this.field(o, at, depth + 1),
      })),
    };
  }

  private variantLabel(o: JsonObject): string | null {
    const properties = objectAt(this.merged(o), 'properties') ?? {};
    for (const value of Object.values(properties)) {
      if (!isObject(value)) continue;
      const tag = this.resolve(value)['const'];
      if (typeof tag === 'string') return tag;
    }
    return stringAt(o, 'title') ?? this.baseType(o);
  }
}

function choiceOf(value: unknown): Choice[] {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return [{ value, label: String(value), description: null }];
  }
  return [];
}

function nameOf(summary: string | null, operationId: string): string {
  return summary && /^[a-z][a-z0-9_.-]*$/.test(summary) ? summary : operationId;
}

function groupsOf(spec: JsonObject): Map<string, string> {
  const groups = new Map<string, string>();
  for (const group of listAt(spec, 'x-tagGroups').filter(isObject)) {
    const name = stringAt(group, 'name');
    if (!name) continue;
    for (const tag of listAt(group, 'tags')) if (typeof tag === 'string') groups.set(tag, name);
  }
  return groups;
}

function hasDryRun(op: JsonObject): boolean {
  return listAt(op, 'parameters').some(
    p => isObject(p) && p['name'] === 'dryRun' && p['in'] === 'query',
  );
}

function unsupportedParameters(op: JsonObject): string[] {
  return listAt(op, 'parameters')
    .filter(isObject)
    .filter(p => !(p['name'] === 'dryRun' && p['in'] === 'query'))
    .map(p => `${stringAt(p, 'in') ?? '?'}:${stringAt(p, 'name') ?? '?'}`);
}

function requestSchema(op: JsonObject): JsonObject | null {
  const body = objectAt(op, 'requestBody');
  if (!body) return null;
  const json = objectAt(objectAt(body, 'content') ?? {}, 'application/json');
  return json ? objectAt(json, 'schema') : null;
}

export function buildCatalog(spec: unknown): Catalog {
  if (!isObject(spec)) throw new Error('OpenAPI spec is not an object');
  const paths = objectAt(spec, 'paths');
  if (!paths) throw new Error('OpenAPI spec has no paths');
  const reader = new SchemaReader(objectAt(objectAt(spec, 'components') ?? {}, 'schemas') ?? {});
  const groups = groupsOf(spec);
  const verbs: Verb[] = [];
  const unreachable: Unreachable[] = [];

  for (const [path, item] of Object.entries(paths)) {
    if (!isObject(item)) continue;
    for (const method of METHODS) {
      const op = objectAt(item, method);
      if (!op) continue;
      const operationId = stringAt(op, 'operationId') ?? `${method} ${path}`;
      const miss = (reason: string) => unreachable.push({ operationId, path, method, reason });
      if (method !== 'get' && method !== 'post') {
        miss(`${method.toUpperCase()} is not a verb method`);
        continue;
      }
      const params = unsupportedParameters(op);
      if (params.length > 0) {
        miss(`parameters outside the request body: ${params.join(', ')}`);
        continue;
      }
      const body = requestSchema(op);
      if (!body && objectAt(op, 'requestBody')) {
        miss('request body is not application/json');
        continue;
      }
      const name = nameOf(stringAt(op, 'summary'), operationId);
      const tag = listAt(op, 'tags').find((t): t is string => typeof t === 'string') ?? 'other';
      const noun = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : tag;
      verbs.push({
        name,
        operationId,
        path,
        method,
        noun,
        tag,
        group: groups.get(tag) ?? humanize(tag),
        description: stringAt(op, 'description') ?? '',
        mutates: hasDryRun(op),
        role: oneOf(ROLES, stringAt(op, 'x-orca-role')),
        risk: oneOf(RISKS, stringAt(op, 'x-orca-risk')),
        input: body ? reader.props(body, noun, 0) : [],
      });
    }
  }

  verbs.sort((a, b) => a.name.localeCompare(b.name));
  const info = objectAt(spec, 'info');
  return { version: (info && stringAt(info, 'version')) ?? 'unknown', verbs, unreachable };
}

const RANK: Record<Role, number> = { any: 0, read: 1, admin: 2, 'super-admin': 3 };

export function requiredRole(verb: Verb): Role {
  return verb.role ?? (verb.mutates ? 'admin' : 'any');
}

export function canRun(verb: Verb, role: string): boolean {
  const held = oneOf(ROLES, role);
  return (held ? RANK[held] : 0) >= RANK[requiredRole(verb)];
}

function score(hay: string, needle: string): number {
  if (hay === needle) return 1000;
  if (hay.startsWith(needle)) return 500 + needle.length;
  const idx = hay.indexOf(needle);
  return idx >= 0 ? 200 - Math.min(idx, 150) : 0;
}

export function searchVerbs(verbs: Verb[], query: string): Verb[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return verbs;
  const scored = verbs.map(verb => {
    const name = verb.name.toLowerCase();
    const words = `${verb.group} ${verb.description}`.toLowerCase();
    let total = 0;
    for (const term of terms) {
      const s = Math.max(score(name, term) * 2, score(words, term) > 0 ? 100 : 0);
      if (s === 0) return { verb, total: 0 };
      total += s;
    }
    return { verb, total };
  });
  return scored
    .filter(s => s.total > 0)
    .sort((a, b) => b.total - a.total || a.verb.name.localeCompare(b.verb.name))
    .map(s => s.verb);
}
