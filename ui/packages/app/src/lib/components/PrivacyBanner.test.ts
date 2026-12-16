import { render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MeOk } from '$lib/client/types.gen';
import { canTogglePrivacy, setPrivacy } from '$lib/privacy/privacy.svelte';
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
