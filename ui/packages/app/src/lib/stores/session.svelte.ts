import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import {
  sessionsCreate,
  sessionsDelete,
  sessionsGet,
  sessionsPasswordCreate,
  signupGet,
  usersBootstrapCreate,
} from '$lib/client/sdk.gen';
import type { OrcaSession, OrcaUser, SignupStatus } from '$lib/client/types.gen';
import { errorMessage } from '$lib/utils/error';
import { uuid7 } from '$lib/utils/uuid7';

const CURRENT = 'current';
// orca's spec asks for `id` in the query too, and orca refuses it there, so the
// query is given for the type and never sent.
const current = { path: { id: CURRENT }, query: { id: CURRENT }, querySerializer: () => '' };

type State = { kind: 'loading' } | { kind: 'anonymous' } | { kind: 'signed-in'; user: OrcaSession };

let state = $state<State>({ kind: 'loading' });

export function sessionSnapshot(): State {
  return state;
}

function refusal(res: { error?: unknown }, fallback: string): Error {
  return new Error(res.error ? errorMessage(res.error) : fallback);
}

export async function refreshSession(): Promise<State> {
  try {
    const res = await sessionsGet({ ...current, throwOnError: false });
    state =
      res.response?.ok && res.data ? { kind: 'signed-in', user: res.data } : { kind: 'anonymous' };
  } catch (e) {
    console.error('[session] sessionsGet threw', e);
    state = { kind: 'anonymous' };
  }
  return state;
}

export async function signupStatus(invite?: string | null): Promise<SignupStatus | null> {
  const res = await signupGet({ query: invite ? { invite } : {}, throwOnError: false });
  return res.data ?? null;
}

export async function signIn(username: string, password: string): Promise<void> {
  const res = await sessionsCreate({
    body: { kind: 'web', username, password },
    throwOnError: false,
  });
  if (!res.response?.ok || res.data?.kind !== 'applied') throw refusal(res, 'sign-in failed');
  await refreshSession();
}

export interface SignUpDraft {
  username: string;
  password?: string | null;
  token?: string | null;
  invite?: string | null;
}

export async function signUp(draft: SignUpDraft): Promise<OrcaUser> {
  const id = uuid7();
  const res = await usersBootstrapCreate({
    path: { id },
    body: { id, ...draft },
    throwOnError: false,
  });
  if (!res.response?.ok || res.data?.kind !== 'applied') throw refusal(res, 'sign-up failed');
  if (draft.password) await signIn(draft.username, draft.password);
  return res.data.value;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await sessionsPasswordCreate({
    path: { id: CURRENT },
    body: { id: CURRENT, currentPassword, newPassword },
    throwOnError: false,
  });
  if (!res.response?.ok) throw refusal(res, 'change password failed');
}

export async function signOut(): Promise<void> {
  await sessionsDelete({ ...current, throwOnError: false });
  state = { kind: 'anonymous' };
  await goto(resolve('/signin'));
}
