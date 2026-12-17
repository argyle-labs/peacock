import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authChangePassword, authMe, authSignin, authSignup } from '$lib/client/sdk.gen';
import {
  changePassword,
  refreshSession,
  signIn,
  signUp,
  stopSessionRetry,
} from './session.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));

vi.mock('$lib/client/sdk.gen', () => ({
  authChangePassword: vi.fn(),
  authMe: vi.fn(),
  authSignin: vi.fn(),
  authSignout: vi.fn(),
  authSignup: vi.fn(),
  authSignupStatus: vi.fn(),
}));

const refused = (error: string) => ({
  data: undefined,
  error: { error },
  response: new Response(null, { status: 401 }),
});

beforeEach(() => {
  stopSessionRetry();
  vi.mocked(authMe).mockResolvedValue({
    data: undefined,
    error: undefined,
    response: new Response(null, { status: 401 }),
  } as never);
});

// The global client throws on non-2xx; each call opts out so the store can
// surface the server's message instead of the thrown error body.
describe('session store', () => {
  it.each([
    [401, 'anonymous'],
    [403, 'unreachable'],
    [500, 'unreachable'],
    [503, 'unreachable'],
  ])('a %i from authMe means %s', async (status, kind) => {
    vi.mocked(authMe).mockResolvedValue({
      data: undefined,
      error: undefined,
      response: new Response(null, { status }),
    } as never);
    expect((await refreshSession()).kind).toBe(kind);
  });

  it('retries while unreachable, backing off, and stops once orca answers', async () => {
    vi.useFakeTimers();
    try {
      const down = {
        data: undefined,
        error: undefined,
        response: new Response(null, { status: 503 }),
      };
      const up = {
        data: undefined,
        error: undefined,
        response: new Response(null, { status: 401 }),
      };
      vi.mocked(authMe).mockReset();
      vi.mocked(authMe).mockResolvedValueOnce(down as never);
      vi.mocked(authMe).mockResolvedValueOnce(down as never);
      vi.mocked(authMe).mockResolvedValue(up as never);
      expect((await refreshSession()).kind).toBe('unreachable');
      await vi.advanceTimersByTimeAsync(999);
      expect(vi.mocked(authMe)).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(vi.mocked(authMe)).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1_999);
      expect(vi.mocked(authMe)).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(vi.mocked(authMe)).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(vi.mocked(authMe)).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores an older session check that answers last', async () => {
    let answerOld: (value: unknown) => void = () => undefined;
    vi.mocked(authMe).mockReturnValueOnce(
      new Promise(done => {
        answerOld = done;
      }) as never,
    );
    vi.mocked(authMe).mockResolvedValueOnce({
      data: { role: 'admin', user_id: 'u1', username: 'alex' },
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    const older = refreshSession();
    expect((await refreshSession()).kind).toBe('signed-in');
    answerOld({ data: undefined, error: undefined, response: new Response(null, { status: 401 }) });
    expect((await older).kind).toBe('signed-in');
  });

  it('signing out keeps privacy masked, forgets its aliases, and loads sign-in', async () => {
    vi.resetModules();
    localStorage.setItem('orca-privacy', 'on');
    const privacy = await import('$lib/privacy/privacy.svelte');
    const session = await import('./session.svelte');
    privacy.enforcePrivacyFor({ role: 'admin', user_id: 'u1', username: 'alex' }, vi.fn());
    privacy.masker.learn([{ name: 'alphahost', prefix: 'node-' }]);
    privacy.masker.maskText('alphahost');
    const reload = vi.fn();
    const assign = vi.fn();
    vi.stubGlobal('location', { reload, assign });
    const { goto } = await import('$app/navigation');
    vi.mocked(goto).mockClear();
    await session.signOut();
    expect(privacy.isPrivacyOn()).toBe(true);
    expect(privacy.privacyOffPending()).toBe(true);
    expect(localStorage.getItem('orca-privacy')).toBeNull();
    expect(privacy.masker.aliases()).toEqual([]);
    expect(privacy.displayText('alphahost')).not.toContain('alphahost');
    expect(reload).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('/signin');
    expect(goto).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('a network failure is unreachable, not signed out', async () => {
    vi.mocked(authMe).mockRejectedValue(new TypeError('Failed to fetch'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await refreshSession()).kind).toBe('unreachable');
  });

  it('signIn calls without throwing and surfaces the server error', async () => {
    vi.mocked(authSignin).mockResolvedValue(refused('invalid username or password'));
    await expect(signIn('operator', 'wrong')).rejects.toThrow('invalid username or password');
    expect(vi.mocked(authSignin)).toHaveBeenCalledWith(
      expect.objectContaining({ throwOnError: false }),
    );
  });

  it('signUp calls without throwing and surfaces the server error', async () => {
    vi.mocked(authSignup).mockResolvedValue(refused('username taken'));
    await expect(signUp('operator', 'secret')).rejects.toThrow('username taken');
    expect(vi.mocked(authSignup)).toHaveBeenCalledWith(
      expect.objectContaining({ throwOnError: false }),
    );
  });

  it('changePassword calls without throwing and surfaces the server error', async () => {
    vi.mocked(authChangePassword).mockResolvedValue(refused('current password is wrong'));
    await expect(changePassword('old', 'new')).rejects.toThrow('current password is wrong');
    expect(vi.mocked(authChangePassword)).toHaveBeenCalledWith(
      expect.objectContaining({ throwOnError: false }),
    );
  });
});
