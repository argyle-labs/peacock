/**
 * Sidebar navigation sections.
 *
 * Reset to empty by the UI rebuild: an entry lands here only when its route
 * exists and is wired to the generated client. Items default to rendering as
 * `<button disabled>` rather than `<a>` until `enabled: true`, so a section can
 * be stubbed in nav without implying a working page.
 */

import type { RouteId } from '$app/types';

export type PageRoute = Exclude<RouteId, `${string}[${string}`>;

export interface NavItem {
  label: string;
  href: PageRoute;
  icon: string;
  enabled?: boolean;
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
    ],
  },
  {
    label: 'Control',
    items: [{ label: 'Control', href: '/control', icon: '⌘', enabled: true }],
  },
  {
    label: 'Delivery',
    items: [{ label: 'Releases', href: '/releases', icon: '🚀', enabled: true }],
  },
];
