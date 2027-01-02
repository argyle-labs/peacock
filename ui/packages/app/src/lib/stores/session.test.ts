import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  sessionsCreate,
  sessionsGet,
  sessionsPasswordCreate,
  usersBootstrapCreate,
} from '$lib/client/sdk.gen';
import { changePassword, signIn, signUp } from './session.svelte';

vi.mock('$lib/client/sdk.gen', () => ({
  sessionsCreate: vi.fn(),
  sessionsGet: vi.fn(),
  sessionsDelete: vi.fn(),
  sessionsPasswordCreate: vi.fn(),
  signupGet: vi.fn(),
  usersBootstrapCreate: vi.fn(),
}));

const refused = (message: string) => ({
  data: undefined,
  error: { code: 'unauthorized', message },
  response: new Response(null, { status: 401 }),
});

beforeEach(() => {
  vi.mocked(sessionsGet).mockResolvedValue(refused('signed out') as never);
});

describe('session store', () => {
  it('signIn creates a web session and surfaces the server error', async () => {
    vi.mocked(sessionsCreate).mockResolvedValue(refused('invalid username or password') as never);
    await expect(signIn('operator', 'wrong')).rejects.toThrow('invalid username or password');
    expect(vi.mocked(sessionsCreate)).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { kind: 'web', username: 'operator', password: 'wrong' },
        throwOnError: false,
      }),
    );
  });

  it('signUp bootstraps a user and surfaces the server error', async () => {
    vi.mocked(usersBootstrapCreate).mockResolvedValue(refused('username taken') as never);
    await expect(signUp({ username: 'operator', password: 'secret' })).rejects.toThrow(
      'username taken',
    );
    expect(vi.mocked(usersBootstrapCreate)).toHaveBeenCalledWith(
      expect.objectContaining({ throwOnError: false }),
    );
    const id = vi.mocked(usersBootstrapCreate).mock.lastCall?.[0].path.id;
    expect(id?.charAt(14)).toBe('7');
  });

  it('changePassword posts to the current session and surfaces the server error', async () => {
    vi.mocked(sessionsPasswordCreate).mockResolvedValue(
      refused('current password is wrong') as never,
    );
    await expect(changePassword('old', 'new')).rejects.toThrow('current password is wrong');
    expect(vi.mocked(sessionsPasswordCreate)).toHaveBeenCalledWith(
      expect.objectContaining({
        path: { id: 'current' },
        body: { id: 'current', currentPassword: 'old', newPassword: 'new' },
        throwOnError: false,
      }),
    );
  });
});
