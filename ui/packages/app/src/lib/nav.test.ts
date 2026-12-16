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

  it.each([
    '/dashboard',
    '/topology',
    '/network',
    '/systems/abc',
    '/services/new',
    '/plugins',
    '/people',
    '/backups',
    '/jobs',
    '/setup',
    '/kiosk',
  ])('%s is admin-only', path => {
    expect(isAdminPath(path)).toBe(true);
  });

  it.each(['/', '/media', '/requests', '/account/password', '/kiosky'])(
    '%s is open to everyone',
    path => {
      expect(isAdminPath(path)).toBe(false);
    },
  );

  it('every admin nav item is an admin path', () => {
    for (const item of NAV_ITEMS.filter(i => i.adminOnly))
      expect(isAdminPath(item.href)).toBe(true);
  });

  it('Home is current only on the root', () => {
    const [home] = NAV_ITEMS;
    expect(home && isCurrent(home, '/')).toBe(true);
    expect(home && isCurrent(home, '/media')).toBe(false);
  });

  it('gives a member Home and Media as tabs with Requests in the menu', () => {
    const { tabs, more } = splitTabs(navItems('member'));
    expect(tabs.map(i => i.label)).toEqual(['Home', 'Media']);
    expect(more.map(i => i.label)).toEqual(['Requests']);
  });

  it('adds Dashboard to an admin tab bar and moves the rest to the menu', () => {
    const { tabs, more } = splitTabs(navItems('admin'));
    expect(tabs.map(i => i.label)).toEqual(['Home', 'Media', 'Dashboard']);
    expect(more.map(i => i.label)).toEqual(['Requests', 'Topology', 'Network', 'Systems']);
  });
});
