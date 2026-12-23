/**
 * Sidebar navigation sections.
 *
 * Reset to empty by the UI rebuild: an entry lands here only when its route
 * exists and is wired to the generated client. Items default to rendering as
 * `<button disabled>` rather than `<a>` until `enabled: true`, so a section can
 * be stubbed in nav without implying a working page.
 */

import type { RouteId } from '$app/types';

export interface NavItem {
  label: string;
  href: RouteId;
  icon: string;
  enabled?: boolean;
  admin?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Fleet',
    items: [
      { label: 'Systems', href: '/systems', icon: '🖧', enabled: true },
      { label: 'Actions', href: '/actions', icon: '✋', enabled: true },
      { label: 'Storage', href: '/storage', icon: '🗄', enabled: true, admin: true },
      { label: 'Network', href: '/network', icon: '🌐', enabled: true, admin: true },
    ],
  },
  {
    label: 'Delivery',
    items: [{ label: 'Releases', href: '/releases', icon: '🚀', enabled: true }],
  },
];

const ADMIN_ROLES = new Set(['admin', 'super-admin']);

export function navFor(role: string | null): NavSection[] {
  const admin = role !== null && ADMIN_ROLES.has(role);
  return NAV_SECTIONS.map(section => ({
    ...section,
    items: section.items.filter(item => admin || item.admin !== true),
  })).filter(section => section.items.length);
}
