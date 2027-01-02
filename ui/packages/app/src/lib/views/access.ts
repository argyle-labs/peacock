import { sessionSnapshot } from '$lib/stores/session.svelte';
import type { VerbAccess } from './document';

/** Whether the signed-in role satisfies an access. orca decides again on every call. */
export function allowed(access: VerbAccess | undefined): boolean {
  const session = sessionSnapshot();
  if (!access || session.kind !== 'signed-in') return false;
  const roles: string[] = session.user.roles ?? [session.user.role];
  return roles.includes(access.role);
}
