import { beforeEach, describe, expect, it, vi } from 'vitest';
import { goto } from '$app/navigation';
import { sessionSnapshot } from '$lib/stores/session.svelte';
import { applyAuthRedirect } from './authRedirect.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));
vi.mock('$lib/stores/session.svelte', () => ({
  sessionSnapshot: vi.fn(),
  signupStatus: vi.fn(() => Promise.resolve(null)),
}));

const signedIn = (role: string) =>
  vi.mocked(sessionSnapshot).mockReturnValue({
    kind: 'signed-in',
    user: { role, user_id: 'u', username: 'u' },
  });

beforeEach(() => vi.mocked(goto).mockClear());

describe('role-aware routing', () => {
  it('leaves a standard user on an admin route so the shell can say it is not available', () => {
    signedIn('read');
    applyAuthRedirect('/dashboard');
    expect(goto).not.toHaveBeenCalled();
  });

  it('sends a signed-in user off the sign-in page to Home', () => {
    signedIn('read');
    applyAuthRedirect('/signin');
    expect(goto).toHaveBeenCalledWith('/');
  });

  it('lets an admin open admin routes', () => {
    signedIn('admin');
    applyAuthRedirect('/systems/abc');
    expect(goto).not.toHaveBeenCalled();
  });
});
