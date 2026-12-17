import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeOk } from '$lib/client/types.gen';
import { canTogglePrivacy, enforcePrivacyFor, setPrivacy } from '$lib/privacy/privacy.svelte';
import PrivacyBanner from './PrivacyBanner.svelte';

beforeEach(() => {
  setPrivacy(true, () => undefined);
});

const user = (role: string) => ({ username: 'alex', role }) as unknown as MeOk;

describe('privacy banner', () => {
  it('offers Turn off to whoever sees the toggle', () => {
    render(PrivacyBanner, { canTurnOff: canTogglePrivacy(user('admin')) });
    expect(screen.getByRole('button', { name: 'Turn off' })).toBeInTheDocument();
  });

  it('hides Turn off from anyone without the toggle', () => {
    expect(canTogglePrivacy(null)).toBe(false);
    render(PrivacyBanner, { canTurnOff: canTogglePrivacy(user('viewer')) });
    expect(screen.getByText('Privacy mode on')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn off' })).toBeNull();
  });
});

describe('privacy banner while turning off', () => {
  it('offers a reload once privacy is set to turn off', async () => {
    setPrivacy(false, () => undefined);
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    render(PrivacyBanner, { canTurnOff: true });
    expect(screen.getByText('Privacy mode on')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn off' })).toBeNull();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Reload to finish turning privacy off' }),
    );
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('privacy banner when storage cannot forget privacy', () => {
  it('says privacy could not be turned off and offers no reload', () => {
    enforcePrivacyFor({ role: 'admin', user_id: 'u1', username: 'alex' }, () => undefined);
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const reload = vi.fn();
    enforcePrivacyFor(null, reload);
    removeItem.mockRestore();
    render(PrivacyBanner, { canTurnOff: true });
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText('Privacy mode on')).toBeInTheDocument();
    expect(screen.getByText('Privacy could not be turned off in this browser')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
