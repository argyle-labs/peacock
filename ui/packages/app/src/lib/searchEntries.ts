import type { DesignData } from '$lib/design/types';
import type { NavItem } from '$lib/nav';

export interface SearchEntry {
  id: string;
  label: string;
  sub: string;
  section: 'Pages' | 'Systems' | 'Services' | 'Apps' | 'Media';
  target:
    | { kind: 'page'; href: NavItem['href'] }
    | { kind: 'system'; id: string }
    | { kind: 'service'; id: string };
}

export const SECTIONS: SearchEntry['section'][] = ['Pages', 'Apps', 'Services', 'Systems', 'Media'];

export function searchEntries(
  data: DesignData,
  pages: NavItem[],
  user: { id: string; admin: boolean } | null,
): SearchEntry[] {
  const granted = new Set(
    (user ? (data.myServices[user.id] ?? []) : [])
      .filter(s => s.access === 'granted')
      .map(s => s.serviceId),
  );
  return [
    ...pages.map(p => ({
      id: `page:${p.href}`,
      label: p.label,
      sub: '',
      section: 'Pages' as const,
      target: { kind: 'page' as const, href: p.href },
    })),
    ...data.services
      .filter(s => granted.has(s.id))
      .map(s => ({
        id: `app:${s.id}`,
        label: s.name,
        sub: s.app,
        section: 'Apps' as const,
        target: { kind: 'page' as const, href: '/requests' as const },
      })),
    ...(user?.admin
      ? [
          ...data.services.map(s => ({
            id: `service:${s.id}`,
            label: s.name,
            sub: s.app,
            section: 'Services' as const,
            target: { kind: 'service' as const, id: s.id },
          })),
          ...data.systems.map(s => ({
            id: `system:${s.id}`,
            label: s.name,
            sub: s.os,
            section: 'Systems' as const,
            target: { kind: 'system' as const, id: s.id },
          })),
        ]
      : []),
    ...data.media.map(m => ({
      id: `media:${m.id}`,
      label: m.title,
      sub: m.library,
      section: 'Media' as const,
      target: { kind: 'page' as const, href: '/media' as const },
    })),
  ];
}

function score(hay: string, needle: string): number {
  if (hay === needle) return 1000;
  if (hay.startsWith(needle)) return 500 + needle.length;
  const at = hay.indexOf(needle);
  if (at >= 0) return 200 - at;
  const initials = hay
    .split(/[\s._-]+/)
    .map(w => w[0])
    .join('');
  if (initials.startsWith(needle)) return 150;
  let from = 0;
  for (const c of needle) {
    from = hay.indexOf(c, from);
    if (from === -1) return 0;
    from += 1;
  }
  return 50;
}

export function rankEntries(entries: SearchEntry[], query: string, limit = 40): SearchEntry[] {
  const term = query.trim().toLowerCase();
  const matched = term
    ? entries
        .map(e => ({
          e,
          s: Math.max(score(e.label.toLowerCase(), term), score(e.sub.toLowerCase(), term) / 2),
        }))
        .filter(x => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .map(x => x.e)
    : entries.filter(e => e.section === 'Pages');
  return SECTIONS.flatMap(section => matched.filter(e => e.section === section)).slice(0, limit);
}
