import type { Row } from '@peacock/ui-kit';
import { client } from '$lib/client/client.gen';
import { activitiesPatch } from '$lib/client/sdk.gen';
import type { Error as OrcaError, ExecutionPlan } from '$lib/client/types.gen';
import { refreshSession } from '$lib/stores/session.svelte';
import { errorMessage } from '$lib/utils/error';
import type { VerbAccess, ViewField } from './document';

/** One write the views document describes, aimed at the collection or at one item. */
export interface Operation {
  key: string;
  title: string;
  description?: string | null | undefined;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  url: string;
  id?: string | undefined;
  access: VerbAccess;
  fields: ViewField[];
  /** The item whose values the form starts from. */
  from?: Row | undefined;
  /** A patch sends only what was changed; every other form sends what is filled in. */
  sends: 'changes' | 'values';
  plannable: boolean;
  destructive: boolean;
}

export type Written =
  { kind: 'applied'; value: unknown } | { kind: 'plan'; plan: ExecutionPlan } | { kind: 'unknown' };

export interface Refusal {
  /** The HTTP status; 0 when orca was not reached. */
  status: number;
  message: string;
  detail?: string | null | undefined;
  remediation: NonNullable<OrcaError['remediation']>;
}

export type Outcome = { ok: true; written: Written } | { ok: false; refusal: Refusal };

interface Answered {
  data?: unknown;
  error?: unknown;
  response?: Response | undefined;
}

export async function send(
  operation: Operation,
  body: Row | undefined,
  dryRun: boolean,
): Promise<Outcome> {
  return outcomeOf(
    await client.request({
      method: operation.method,
      url: operation.url,
      ...(operation.id !== undefined && { path: { id: operation.id } }),
      ...(dryRun && { query: { dryRun: 'true' } }),
      ...(body && { body, headers: { 'Content-Type': 'application/json' } }),
      throwOnError: false,
    }),
  );
}

/** Applies exactly the plan orca recorded, with the phrase a typed confirmation asks for. */
export async function applyPlan(
  planId: string,
  confirmation: string | undefined,
): Promise<Outcome> {
  return outcomeOf(
    await activitiesPatch({
      path: { id: planId },
      body: { state: 'completed', ...(confirmation !== undefined && { confirmation }) },
      throwOnError: false,
    }),
  );
}

async function outcomeOf({ data, error, response }: Answered): Promise<Outcome> {
  if (response?.ok) return { ok: true, written: data as Written };
  if (response?.status === 401) await refreshSession();
  const { detail, remediation } = (error ?? {}) as Partial<OrcaError>;
  return {
    ok: false,
    refusal: {
      status: response?.status ?? 0,
      message: errorMessage(error),
      detail,
      remediation: remediation ?? [],
    },
  };
}
