import { beforeEach, describe, expect, it } from 'vitest';
import { isSidebarCollapsed, setSidebarCollapsed } from './sidebar.svelte';

beforeEach(() => {
  setSidebarCollapsed(false);
});

describe('sidebar', () => {
  it('starts expanded', () => {
    expect(isSidebarCollapsed()).toBe(false);
  });

  it('remembers a collapse across reloads', () => {
    setSidebarCollapsed(true);
    expect(isSidebarCollapsed()).toBe(true);
    expect(localStorage.getItem('orca-sidebar')).toBe('collapsed');
    setSidebarCollapsed(false);
    expect(localStorage.getItem('orca-sidebar')).toBeNull();
  });
});
