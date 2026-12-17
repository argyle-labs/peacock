// Browser session store. Wraps the hey-api auth endpoints. The HttpOnly
// session cookie is set/cleared by the server; this store only mirrors the
// "who am I" result so the UI can branch on signed-in state.

import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import {
  authChangePassword,
  authMe,
  authSignin,
  authSignout,
  authSignup,
  authSignupStatus,
} from '$lib/client/sdk.gen';
import type { MeOk, SignupStatus } from '$lib/client/types.gen';
import { enforcePrivacyFor, isPrivacyOn, privacyOffStuck } from '$lib/privacy/privacy.svelte';
import { errorMessage } from '$lib/utils/error';

type State =
  | { kind: 'loading' }
  | { kind: 'anonymous' }
  | { kind: 'unreachable' }
  | { kind: 'signed-in'; user: MeOk };

let state = $state<State>({ kind: 'loading' });

export function sessionSnapshot(): State {
  return state;
}

const RETRY_FIRST_MS = 1_000;
const RETRY_MAX_MS = 30_000;

let retryDelay = RETRY_FIRST_MS;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let latestCheck = 0;

function retryLater() {
  if (retryTimer !== null) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void refreshSession();
  }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
}

export function stopSessionRetry() {
  if (retryTimer !== null) clearTimeout(retryTimer);
  retryTimer = null;
  retryDelay = RETRY_FIRST_MS;
}

async function checkSession(): Promise<State> {
  try {
    const res = await authMe({ throwOnError: false });
    if (res.response?.ok && res.data) return { kind: 'signed-in', user: res.data };
    if (res.response?.status === 401) return { kind: 'anonymous' };
    return { kind: 'unreachable' };
  } catch (e) {
    console.error('[session] authMe threw', e);
    return { kind: 'unreachable' };
  }
}

export async function refreshSession(): Promise<State> {
  const check = ++latestCheck;
  const next = await checkSession();
  if (check !== latestCheck) return state;
  state = next;
  if (state.kind === 'unreachable') retryLater();
  else stopSessionRetry();
  return state;
}

export async function signupStatus(): Promise<SignupStatus | null> {
  const res = await authSignupStatus();
  return res.data ?? null;
}

export async function signIn(username: string, password: string): Promise<void> {
  const res = await authSignin({ body: { username, password }, throwOnError: false });
  if (!res.response?.ok || !res.data) {
    const msg = res.error ? errorMessage(res.error) : 'sign-in failed';
    throw new Error(msg);
  }
  await refreshSession();
}

export async function signUp(username: string, password: string): Promise<void> {
  const res = await authSignup({ body: { username, password }, throwOnError: false });
  if (!res.response?.ok || !res.data) {
    const msg = res.error ? errorMessage(res.error) : 'sign-up failed';
    throw new Error(msg);
  }
  await refreshSession();
}

export async function changePassword(
  current_password: string,
  new_password: string,
): Promise<void> {
  const res = await authChangePassword({
    body: { current_password, new_password },
    throwOnError: false,
  });
  if (!res.response?.ok) {
    const msg = (res.error as { error?: string } | undefined)?.error ?? 'change password failed';
    throw new Error(msg);
  }
}

export async function signOut(): Promise<void> {
  await authSignout();
  latestCheck += 1;
  stopSessionRetry();
  const signin = resolve('/signin');
  const reloadsToSignin = isPrivacyOn();
  enforcePrivacyFor(null, () => {
    location.assign(signin);
  });
  state = { kind: 'anonymous' };
  if (!reloadsToSignin || privacyOffStuck()) await goto(signin);
}
