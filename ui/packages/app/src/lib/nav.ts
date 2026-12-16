export type NavHref =
  '/' | '/media' | '/requests' | '/dashboard' | '/topology' | '/network' | '/systems';

export interface NavItem {
  label: string;
  href: NavHref;
  icon: string;
  adminOnly: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/', icon: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5', adminOnly: false },
  { label: 'Media', href: '/media', icon: 'M4 5h16v14H4zM10 9l5 3-5 3z', adminOnly: false },
  {
    label: 'Requests',
    href: '/requests',
    icon: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8z',
    adminOnly: false,
  },
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
    adminOnly: true,
  },
  {
    label: 'Topology',
    href: '/topology',
    icon: 'M12 5v5M12 10l-6 6M12 10l6 6M10 3h4v4h-4zM4 16h4v4H4zM16 16h4v4h-4z',
    adminOnly: true,
  },
  {
    label: 'Network',
    href: '/network',
    icon: 'M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
    adminOnly: true,
  },
  {
    label: 'Systems',
    href: '/systems',
    icon: 'M4 4h16v6H4zM4 14h16v6H4zM7 7h.01M7 17h.01',
    adminOnly: true,
  },
];

const PRIMARY_TABS = new Set<NavHref>(['/', '/media', '/dashboard']);

const ADMIN_ROLES = new Set(['admin', 'super-admin']);

export function isAdmin(role: string): boolean {
  return ADMIN_ROLES.has(role);
}

export function navItems(role: string): NavItem[] {
  return isAdmin(role) ? NAV_ITEMS : NAV_ITEMS.filter(i => !i.adminOnly);
}

export function isCurrent(item: NavItem, pathname: string): boolean {
  return item.href === '/'
    ? pathname === '/'
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export const ADMIN_PATHS = [
  '/dashboard',
  '/topology',
  '/network',
  '/systems',
  '/services',
  '/plugins',
  '/people',
  '/backups',
  '/jobs',
  '/setup',
  '/kiosk',
] as const;

export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATHS.some(path => pathname === path || pathname.startsWith(`${path}/`));
}

export function splitTabs(items: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
  return {
    tabs: items.filter(i => PRIMARY_TABS.has(i.href)),
    more: items.filter(i => !PRIMARY_TABS.has(i.href)),
  };
}
