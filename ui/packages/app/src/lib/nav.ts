export type NavHref =
  '/' | '/browse' | '/requests' | '/dashboard' | '/topology' | '/network' | '/media';

export interface NavItem {
  label: string;
  short: string;
  href: NavHref;
  glyph: string;
}

export type NavArea = 'admin' | 'home';

export const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', short: 'Dashboard', href: '/dashboard', glyph: '◉' },
  { label: 'Topology', short: 'Topology', href: '/topology', glyph: '⌘' },
  { label: 'Network', short: 'Network', href: '/network', glyph: '☰' },
  { label: 'Media', short: 'Media', href: '/media', glyph: '▶' },
];

export const HOME_NAV: NavItem[] = [
  { label: 'Home', short: 'Home', href: '/', glyph: '⌂' },
  { label: 'Browse', short: 'Browse', href: '/browse', glyph: '▦' },
  { label: 'My services & requests', short: 'Requests', href: '/requests', glyph: '☆' },
];

const ADMIN_PREFIXES = [
  '/dashboard',
  '/topology',
  '/network',
  '/media',
  '/systems',
  '/actions',
  '/releases',
];

const ADMIN_ROLES = new Set(['admin', 'super-admin']);

export function isAdmin(role: string): boolean {
  return ADMIN_ROLES.has(role);
}

export function navArea(pathname: string): NavArea {
  return ADMIN_PREFIXES.some(p => pathname === p || pathname.startsWith(`${p}/`))
    ? 'admin'
    : 'home';
}

export function navFor(area: NavArea): NavItem[] {
  return area === 'admin' ? ADMIN_NAV : HOME_NAV;
}

export function isCurrent(item: NavItem, pathname: string): boolean {
  return item.href === '/'
    ? pathname === '/'
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
