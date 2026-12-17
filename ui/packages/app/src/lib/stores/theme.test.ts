import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './theme.svelte';

type Listener = () => void;

function stubSystem(light: boolean) {
  const listeners: Listener[] = [];
  const query = {
    matches: light,
    addEventListener: (_: string, l: Listener) => listeners.push(l),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    flip(next: boolean) {
      query.matches = next;
      for (const l of listeners) l();
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => vi.unstubAllGlobals());

describe('theme mode', () => {
  it('follows a light system preference', async () => {
    stubSystem(true);
    const { systemMode } = await import('./theme.svelte');
    expect(systemMode()).toBe('light');
  });

  it('follows a dark system preference', async () => {
    stubSystem(false);
    const { systemMode } = await import('./theme.svelte');
    expect(systemMode()).toBe('dark');
  });

  it('tracks the system setting live while on system', async () => {
    const system = stubSystem(false);
    const theme = await import('./theme.svelte');
    const stop = theme.followSystemMode();
    expect(theme.getModePreference()).toBe('system');
    expect(theme.getMode()).toBe('dark');
    system.flip(true);
    expect(theme.getMode()).toBe('light');
    stop();
  });

  it('a manual override wins and persists, and system clears it', async () => {
    stubSystem(false);
    const theme = await import('./theme.svelte');
    theme.setModePreference('light');
    expect(theme.getMode()).toBe('light');
    expect(localStorage.getItem('orca-mode')).toBe('light');
    theme.setModePreference('system');
    expect(theme.getMode()).toBe('dark');
    expect(localStorage.getItem('orca-mode')).toBeNull();
  });

  it('cycles system, light, dark, then back to system', async () => {
    stubSystem(false);
    const { nextModePreference } = await import('./theme.svelte');
    expect(nextModePreference('system')).toBe('light');
    expect(nextModePreference('light')).toBe('dark');
    expect(nextModePreference('dark')).toBe('system');
  });
});
