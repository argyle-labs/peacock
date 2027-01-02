import type { Row } from '@peacock/ui-kit';
import type { ViewField } from './document';
import { isBlank, valueAt } from './value';
import type { Operation } from './write';

/** What a form holds: one entry per field, in the shape its control edits. */
export type Values = Record<string, unknown>;
/** Error text by field path, such as `loans.0.to`. */
export type Problems = Partial<Record<string, string>>;

const WHOLE = /^u?int/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Values =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const nested = (field: ViewField): ViewField[] => field.fields ?? [];

/** An object the document gives no fields for; it is edited as JSON. */
export const isFreeForm = (field: ViewField) =>
  nested(field).length === 0 &&
  (field.widget === 'object' || (field.widget === 'list' && !field.item));

export function startingValues(fields: ViewField[], from?: unknown): Values {
  return Object.fromEntries(fields.map(field => [field.key, starting(field, from)]));
}

function starting(field: ViewField, from: unknown): unknown {
  const value = field.widget === 'secret' ? undefined : found(field.key, from);
  const list = Array.isArray(value) ? value : [];
  if (isFreeForm(field)) return isBlank(value) ? '' : JSON.stringify(value, null, 2);
  switch (field.widget) {
    case 'object':
      return withExtras(nested(field), value);
    case 'list':
      return nested(field).length > 0
        ? list.map(item => withExtras(nested(field), item))
        : list.map(String);
    case 'toggle':
      return typeof value === 'boolean' ? value : field.required ? false : null;
    case 'number':
    case 'bytes':
      return typeof value === 'number' ? value : null;
    case 'select':
    case 'timestamp':
      return typeof value === 'string' ? value : null;
    default:
      if (field.reference) return isBlank(value) ? null : String(value);
      return isBlank(value) ? '' : String(value);
  }
}

/** Keeps what an item holds beyond the form's fields, so an edit does not drop it. */
function withExtras(fields: ViewField[], value: unknown): Values {
  return { ...(isRecord(value) ? value : {}), ...startingValues(fields, value) };
}

/** A field's value in an item: at its key, or in the one object of the item that holds it. */
function found(key: string, from: unknown): unknown {
  const own = valueAt(from, key);
  if (own !== undefined || !isRecord(from) || Object.hasOwn(from, key)) return own;
  const holders = Object.values(from).filter(
    (held): held is Values => isRecord(held) && Object.hasOwn(held, key),
  );
  return holders.length === 1 ? holders[0]?.[key] : undefined;
}

/** The value to send, or `undefined` to leave the field out. */
function encoded(field: ViewField, value: unknown): unknown {
  if (isFreeForm(field)) return isBlank(value) ? undefined : parsed(value as string);
  if (field.widget === 'object') {
    const object = encodedObject(nested(field), value);
    return field.required || Object.keys(object).length > 0 ? object : undefined;
  }
  if (field.widget === 'list' && Array.isArray(value)) {
    const items: unknown[] =
      nested(field).length > 0
        ? value.map(item => encodedObject(nested(field), item))
        : value
            .filter(item => item !== '')
            .map((item): unknown => (field.item === 'number' ? Number(item) : item));
    return field.required || items.length > 0 ? items : undefined;
  }
  return isBlank(value) ? undefined : value;
}

function encodedObject(fields: ViewField[], value: unknown): Values {
  const held = isRecord(value) ? value : {};
  const own = new Set(fields.map(field => field.key));
  const extras = Object.entries(held).filter(([key]) => !own.has(key));
  const sent = fields
    .map(field => [field.key, encoded(field, held[field.key])] as const)
    .filter(([, one]) => one !== undefined);
  return Object.fromEntries([...extras, ...sent]);
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** How a patch says a field was emptied. */
function emptied(field: ViewField): unknown {
  if (field.widget === 'list') return [];
  return field.widget === 'text' && !field.reference ? '' : null;
}

/** The request body; for a patch, only the fields that differ from where the form started. */
export function bodyOf(operation: Operation, values: Values): Values {
  const now = encodedObject(operation.fields, values);
  if (operation.sends === 'values') return now;
  const before = encodedObject(operation.fields, startingValues(operation.fields, operation.from));
  return Object.fromEntries(
    operation.fields
      .filter(({ key }) => JSON.stringify(now[key]) !== JSON.stringify(before[key]))
      .map(field => [field.key, now[field.key] ?? emptied(field)]),
  );
}

/** Checks every field against the constraints the document gives. */
export function problemsIn(fields: ViewField[], values: Values, prefix = ''): Problems {
  return Object.assign(
    {},
    ...fields.map((field): Problems => {
      const path = prefix + field.key;
      const value = values[field.key];
      const own = problemWith(field, value);
      if (own) return { [path]: own };
      if (nested(field).length === 0 || encoded(field, value) === undefined) return {};
      if (field.widget === 'object') return problemsIn(nested(field), value as Values, `${path}.`);
      return Object.assign(
        {},
        ...(value as Values[]).map((item, i) => problemsIn(nested(field), item, `${path}.${i}.`)),
      ) as Problems;
    }),
  ) as Problems;
}

function problemWith(field: ViewField, value: unknown): string | undefined {
  const { constraints, required } = field;
  if (isBlank(value)) return required && field.widget !== 'list' ? 'Required.' : undefined;
  if (isFreeForm(field))
    return parsed(value as string) === undefined ? 'This is not JSON.' : undefined;
  if (Array.isArray(value)) return countProblem(field, value.filter(item => item !== '').length);
  if (typeof value === 'number') {
    if (WHOLE.test(constraints.format ?? '') && !Number.isInteger(value))
      return 'Use a whole number.';
    if (constraints.minimum != null && value < constraints.minimum)
      return `Use ${constraints.minimum} or more.`;
    if (constraints.maximum != null && value > constraints.maximum)
      return `Use ${constraints.maximum} or less.`;
  }
  return typeof value === 'string' ? textProblem(field, value) : undefined;
}

function countProblem({ constraints }: ViewField, count: number): string | undefined {
  if (constraints.minItems != null && count < constraints.minItems)
    return `Add at least ${constraints.minItems}.`;
  if (constraints.maxItems != null && count > constraints.maxItems)
    return `Keep at most ${constraints.maxItems}.`;
  return undefined;
}

function textProblem({ constraints }: ViewField, value: string): string | undefined {
  const { minLength, maxLength, pattern, format } = constraints;
  const length = Array.from(value).length;
  if (minLength != null && length < minLength) return `Use at least ${minLength} characters.`;
  if (maxLength != null && length > maxLength) return `Use at most ${maxLength} characters.`;
  if (pattern != null && !matches(pattern, value)) return 'This is not in the expected format.';
  if (format === 'uri' && !URL.canParse(value))
    return 'Use a full URL, such as https://example.com.';
  if (format === 'uuid' && !UUID.test(value)) return 'This is not an id.';
  return undefined;
}

/** orca checks patterns with another engine; one this engine cannot read is left to it. */
function matches(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern, 'u').test(value);
  } catch {
    return true;
  }
}

/** The form field a refusal names. orca's answer has no field of its own, so this reads the
 * path that begins its message, and only when it is a field of this form. */
export function refusedField(fields: ViewField[], message: string): Problems {
  const said = message.replace(/^invalid args for [\w.-]+: /, '');
  const [, missing] = /^missing field `([^`]+)`/.exec(said) ?? [];
  const [, path = missing, reason = missing && 'Required.'] =
    /^([\w.[\]]+): (.+)$/s.exec(said) ?? [];
  if (!path || !reason) return {};
  const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.');
  return holds(fields, keys) ? { [keys.join('.')]: reason } : {};
}

function holds(fields: ViewField[], [key, ...rest]: string[]): boolean {
  const field = fields.find(one => one.key === key);
  if (!field) return false;
  const inner = field.widget === 'list' ? rest.slice(1) : rest;
  return inner.length === 0 || holds(nested(field), inner);
}

/** The problem to show on a field: its own, or for a list of plain values, one of its rows'. */
export function problemAt(problems: Problems, field: ViewField, path: string): string | undefined {
  if (problems[path] || nested(field).length > 0) return problems[path];
  return Object.entries(problems).find(([at]) => at.startsWith(`${path}.`))?.[1];
}

export const isEmptyBody = (body: Row) => Object.keys(body).length === 0;
