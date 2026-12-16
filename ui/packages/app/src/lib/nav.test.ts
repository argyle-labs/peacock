import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, isAdmin, isAdminPath, isCurrent, navItems, splitTabs } from './nav';

const EVERYONE = ['Home', 'Media', 'Requests'];
const ADMIN_ONLY = ['Dashboard', 'Topology', 'Network', 'Systems'];

describe('nav', () => {
  it.each([
    ['super-admin', [...EVERYONE, ...ADMIN_ONLY]],
    ['admin', [...EVERYONE, ...ADMIN_ONLY]],
    ['member', EVERYONE],
    ['read', EVERYONE],
  ])('%s sees %o', (role, labels) => {
    expect(navItems(role).map(i => i.label)).toEqual(labels);
  });

  it.each([
    ['super-admin', true],
    ['admin', true],
    ['member', false],
    ['read', false],
  ])('%s is admin: %s', (role, admin) => {
    expect(isAdmin(role)).toBe(admin);
  });

  it.each(['/dashboard', '/topology', '/network', '/systems/abc'])('%s is admin-only', path => {
    expect(isAdminPath(path)).toBe(true);
  });

  it.each(['/', '/media', '/requests', '/account/password'])('%s is open to everyone', path => {
    expect(isAdminPath(path)).toBe(false);
  });

  it('Home is current only on the root', () => {
    const [home] = NAV_ITEMS;
    expect(home && isCurrent(home, '/')).toBe(true);
    expect(home && isCurrent(home, '/media')).toBe(false);
  });

  it('keeps five or fewer items as tabs', () => {
    expect(splitTabs(navItems('member'))).toEqual({ tabs: navItems('member'), more: [] });
  });

  it('folds the overflow behind More when there are more than five', () => {
    const { tabs, more } = splitTabs(navItems('admin'));
    expect(tabs.map(i => i.label)).toEqual(['Home', 'Media', 'Requests', 'Dashboard']);
    expect(more.map(i => i.label)).toEqual(['Topology', 'Network', 'Systems']);
  });
});
