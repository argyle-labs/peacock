import { afterEach, describe, it, expect, vi } from 'vitest';
import { errorMessage } from './error';

describe('errorMessage', () => {
  it('reads an API error body', () => {
    expect(errorMessage({ error: 'nope' })).toBe('nope');
  });

  it('reads an Error', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
  });

  it('falls back to the string form', () => {
    expect(errorMessage('plain')).toBe('plain');
  });
});

describe('errorMessage in privacy mode', () => {
  afterEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  async function privateErrors() {
    localStorage.setItem('orca-privacy', 'on');
    vi.resetModules();
    const privacy = await import('$lib/privacy/privacy.svelte');
    privacy.masker.learn([{ name: 'alphahost', prefix: 'node-' }]);
    const { errorMessage: message } = await import('./error');
    return { message, PrivacyModeError: privacy.PrivacyModeError };
  }

  it('masks names and addresses in any error', async () => {
    const { message } = await privateErrors();
    expect(message(new Error('could not reach alphahost at 192.0.2.7'))).toBe(
      'could not reach ◆node-1 at 192.•.•.•',
    );
    expect(message({ error: 'alphahost refused' })).toBe('◆node-1 refused');
  });

  it('hides names in any error before the inventory has loaded', async () => {
    localStorage.setItem('orca-privacy', 'on');
    vi.resetModules();
    await import('$lib/privacy/privacy.svelte');
    const { errorMessage: message } = await import('./error');
    expect(message(new Error('could not reach alphahost'))).not.toContain('alphahost');
    expect(message({ error: 'alphahost refused' })).not.toContain('alphahost');
  });

  it("keeps privacy mode's own message readable", async () => {
    const { message, PrivacyModeError } = await privateErrors();
    expect(message(new PrivacyModeError('unmaskable'))).toBe(
      'Privacy mode cannot show this content',
    );
  });
});
