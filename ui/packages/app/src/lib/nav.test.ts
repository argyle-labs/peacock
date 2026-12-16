import { describe, expect, it } from 'vitest';
import { ADMIN_NAV, HOME_NAV, isAdmin, isCurrent, navArea, navFor } from './nav';

describe('nav', () => {
  it.each(['/dashboard', '/topology', '/network', '/media', '/systems/abc', '/releases'])(
    '%s is in the admin area',
    path => {
      expect(navArea(path)).toBe('admin');
    },
  );

  it.each(['/', '/browse', '/requests', '/account/password'])('%s is in the home area', path => {
    expect(navArea(path)).toBe('home');
  });

  it('admin nav is Dashboard, Topology, Network, Media', () => {
    expect(navFor('admin').map(i => i.label)).toEqual([
      'Dashboard',
      'Topology',
      'Network',
      'Media',
    ]);
  });

  it('home nav is Home, Browse, My services & requests', () => {
    expect(navFor('home')).toBe(HOME_NAV);
    expect(HOME_NAV.map(i => i.label)).toEqual(['Home', 'Browse', 'My services & requests']);
  });

  it('only the admin role is admin', () => {
    expect(isAdmin('admin')).toBe(true);
    expect(isAdmin('read')).toBe(false);
  });

  it.each([
    [
      { role: 'super-admin', user_id: '0193a6f0-0000-7000-8000-000000000009', username: 'owner' },
      true,
    ],
    [
      { role: 'admin', user_id: '0193a6f0-0000-7000-8000-00000000000a', username: 'operator' },
      true,
    ],
    [{ role: 'member', user_id: '0193a6f0-0000-7000-8000-00000000000b', username: 'sam' }, false],
    [{ role: 'read', user_id: '0193a6f0-0000-7000-8000-00000000000c', username: 'jo' }, false],
  ])('reads admin off the /api/auth/web/me payload %o', (me, admin) => {
    expect(isAdmin(me.role)).toBe(admin);
  });

  it('Home is current only on the root', () => {
    const [home] = HOME_NAV;
    expect(home && isCurrent(home, '/')).toBe(true);
    expect(home && isCurrent(home, '/browse')).toBe(false);
    const [dashboard] = ADMIN_NAV;
    expect(dashboard && isCurrent(dashboard, '/dashboard')).toBe(true);
  });
});
