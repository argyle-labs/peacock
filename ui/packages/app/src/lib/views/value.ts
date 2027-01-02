import { resolvePath, type Row, type Tone } from '@peacock/ui-kit';
import type { FieldWidget, Severity } from '$lib/client/types.gen';
import type { ResourceView } from './document';

const MISSING = '—';

const tones: Record<Severity, Tone> = {
  ok: 'success',
  info: 'info',
  warning: 'warning',
  critical: 'error',
  unknown: 'neutral',
};

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The value at a key, or at a dotted path such as `health.state`; `undefined` when absent. */
export function valueAt(row: unknown, key: string): unknown {
  const found = resolvePath(row, key);
  return found.ok ? found.value : undefined;
}

export function isBlank(value: unknown): boolean {
  return value == null || value === '' || (Array.isArray(value) && value.length === 0);
}

export function formatValue(value: unknown, widget: FieldWidget): string {
  if (isBlank(value)) return MISSING;
  if (widget === 'secret') return 'Hidden';
  if (Array.isArray(value)) return value.map(item => formatValue(item, 'text')).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value !== 'string') return JSON.stringify(value);
  return widget === 'timestamp' ? formatTimestamp(value) : value;
}

function formatTimestamp(value: string): string {
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? value : dateTime.format(at);
}

/** The id an item is addressed by, `/v1/<resource>/{id}`. */
export function idOf(view: ResourceView, row: Row): string | undefined {
  const id = valueAt(row, view.key ?? 'id');
  return typeof id === 'string' || typeof id === 'number' ? String(id) : undefined;
}

/** What to call an item: its primary field, or else its id. */
export function nameOf(view: ResourceView, row: Row): string {
  const name = valueAt(row, view.primary);
  return isBlank(name) ? (idOf(view, row) ?? view.label) : formatValue(name, 'text');
}

export function statusTone(view: ResourceView, value: unknown): Tone {
  return tones[view.status?.severities[String(value)] ?? 'unknown'];
}
