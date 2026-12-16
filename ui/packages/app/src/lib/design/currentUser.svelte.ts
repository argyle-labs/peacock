import { isAdmin } from '$lib/nav';
import { sessionSnapshot } from '$lib/stores/session.svelte';

export function currentUser(): { name: string; admin: boolean } | null {
  const s = sessionSnapshot();
  return s.kind === 'signed-in' ? { name: s.user.username, admin: isAdmin(s.user.role) } : null;
}
