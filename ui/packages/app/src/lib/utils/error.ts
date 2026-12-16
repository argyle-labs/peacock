import { displayText, PrivacyModeError } from '$lib/privacy/privacy.svelte';

function rawMessage(e: unknown): string {
  if (e && typeof e === 'object') {
    if ('error' in e && typeof e.error === 'string') return e.error;
    if ('message' in e && typeof e.message === 'string') return e.message;
  }
  return String(e);
}

export function errorMessage(e: unknown): string {
  return e instanceof PrivacyModeError ? e.message : displayText(rawMessage(e));
}
