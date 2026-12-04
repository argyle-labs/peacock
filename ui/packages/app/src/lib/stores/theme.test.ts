import { afterEach, describe, expect, it, vi } from 'vitest';
import { systemMode } from './theme.svelte';

// jsdom has no matchMedia.
const prefers = (light: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: light }) as MediaQueryList);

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
