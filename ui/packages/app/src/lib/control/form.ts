import type { Prop } from './catalog';

export type FormValue = Record<string, unknown>;

export function isRecord(value: unknown): value is FormValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asRecord(value: unknown): FormValue {
  return isRecord(value) ? value : {};
}

export function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune).filter(v => v !== undefined);
  if (isRecord(value)) {
    const entries = Object.entries(value)
      .map(([k, v]) => [k, prune(v)] as const)
      .filter(([, v]) => v !== undefined);
    return Object.fromEntries(entries);
  }
  return value;
}

export function initialValue(props: Prop[], prefill: Record<string, string>): FormValue {
  const value: FormValue = {};
  for (const prop of props) {
    const given = prefill[prop.name];
    if (given !== undefined) value[prop.name] = given;
    else if (prop.required && prop.field.kind === 'boolean') value[prop.name] = false;
  }
  return value;
}

export function describeDefault(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value) && value.length === 0) return null;
  return typeof value === 'string' ? value || null : JSON.stringify(value);
}
