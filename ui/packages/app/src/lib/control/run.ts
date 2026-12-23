import { client } from '$lib/client/client.gen';
import type { ExecutionPlan, PlannedChange } from '$lib/client/types.gen';
import { peerHeader } from '$lib/stores/runTool';
import { errorMessage } from '$lib/utils/error';
import type { Verb } from './catalog';
import { isRecord } from './form';

export type Outcome = { ok: true; data: unknown } | { ok: false; message: string };

export async function callVerb(
  verb: Verb,
  body: unknown,
  options: { dryRun: boolean; peer: string | null },
): Promise<Outcome> {
  const request = {
    url: verb.path,
    throwOnError: false as const,
    headers: { 'Content-Type': 'application/json', ...peerHeader(options.peer) },
    ...(options.dryRun ? { query: { dryRun: true } } : {}),
  };
  try {
    const res =
      verb.method === 'get' ? await client.get(request) : await client.post({ ...request, body });
    const response: Response | undefined = res.response;
    if (res.error !== undefined || !response?.ok) {
      const status = response ? `${String(response.status)} ${response.statusText}` : 'no response';
      return {
        ok: false,
        message: res.error === undefined || res.error === '' ? status : errorMessage(res.error),
      };
    }
    return { ok: true, data: res.data };
  } catch (e) {
    return { ok: false, message: errorMessage(e) };
  }
}

export function fieldOf(message: string, names: string[]): string | null {
  for (const match of message.matchAll(/`([A-Za-z0-9_]+)`/g)) {
    const name = match[1];
    if (name && names.includes(name)) return name;
  }
  return null;
}

function asChange(value: unknown): PlannedChange | null {
  if (!isRecord(value)) return null;
  const { target, action, detail } = value;
  if (typeof target !== 'string' || typeof action !== 'string') return null;
  if (detail !== undefined && detail !== null && typeof detail !== 'string') return null;
  return { target, action, detail: detail ?? null };
}

export function asPlan(value: unknown): ExecutionPlan | null {
  if (!isRecord(value) || value['dryRun'] !== true) return null;
  const { tool, summary, detailed, howToExecute, changes, inputs } = value;
  if (
    typeof tool !== 'string' ||
    typeof summary !== 'string' ||
    typeof detailed !== 'boolean' ||
    typeof howToExecute !== 'string'
  ) {
    return null;
  }
  const list = Array.isArray(changes) ? changes.map(asChange) : [];
  if (list.some(c => c === null)) return null;
  return {
    dryRun: true,
    tool,
    summary,
    detailed,
    howToExecute,
    inputs,
    changes: list.filter(c => c !== null),
  };
}
