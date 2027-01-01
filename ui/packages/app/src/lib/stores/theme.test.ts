import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMode, setModePreference, systemMode } from './theme.svelte';

const prefers = (light: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    () => ({ matches: light, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList,
  );

afterEach(() => vi.unstubAllGlobals());

describe('systemMode', () => {
  it('follows a light system preference', () => {
    prefers(true);
    expect(systemMode()).toBe('light');
  });

  it('follows a dark system preference', () => {
    prefers(false);
    expect(systemMode()).toBe('dark');
  });
});

describe('mode preference', () => {
  it('an explicit override wins over the system', () => {
    setModePreference('light');
    expect(getMode()).toBe('light');
    setModePreference('dark');
    expect(getMode()).toBe('dark');
  });
});
