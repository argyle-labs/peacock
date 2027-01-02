import { client } from '$lib/client/client.gen';
import { refreshSession } from '$lib/stores/session.svelte';
import { errorMessage } from '$lib/utils/error';

export type Answer<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'forbidden' }
  | { kind: 'missing' }
  | { kind: 'failed'; message: string };

export interface ReadOptions {
  path?: Record<string, string>;
  query?: Record<string, string>;
}

/** GETs a path the views document names, and sorts the answer into what a screen can show. */
export async function read<T>(url: string, options: ReadOptions = {}): Promise<Answer<T>> {
  const { data, error, response } = await client.get({ url, ...options, throwOnError: false });
  if (response?.ok) return { kind: 'ok', data: data as T };
  if (response?.status === 403) return { kind: 'forbidden' };
  if (response?.status === 404) return { kind: 'missing' };
  if (response?.status === 401) await refreshSession();
  return {
    kind: 'failed',
    message: described(error) ?? `orca answered ${response?.status ?? 'nothing'}`,
  };
}

function described(error: unknown): string | undefined {
  const empty = !(error instanceof Error) && Object.keys(error ?? {}).length === 0;
  return empty ? undefined : errorMessage(error);
}
