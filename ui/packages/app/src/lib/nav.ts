import type { RouteId } from '$app/types';
import type { Accent, FontSize, ModePreference } from '$lib/stores/theme.svelte';

export interface NavItem {
  label: string;
  href: RouteId;
  icon: string;
  enabled?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export interface ShellText {
  openNav: string;
  closeNav: string;
  toggleNavHint: string;
  comingSoon: string;
  themeSettings: string;
  accent: string;
  mode: string;
  fontSize: string;
  accents: Record<Accent, string>;
  modes: Record<ModePreference, string>;
  fontSizes: Record<FontSize, string>;
}

export interface ShellSource {
  sections(): NavSection[];
  text(): ShellText;
}

const STATIC_SECTIONS: NavSection[] = [
  {
    label: 'Fleet',
    items: [
      { label: 'Systems', href: '/systems', icon: '🖧', enabled: true },
      { label: 'Actions', href: '/actions', icon: '✋', enabled: true },
    ],
  },
  {
    label: 'Delivery',
    items: [{ label: 'Releases', href: '/releases', icon: '🚀', enabled: true }],
  },
];

const STATIC_TEXT: ShellText = {
  openNav: 'Open navigation',
  closeNav: 'Close navigation',
  toggleNavHint: 'Toggle navigation (⌘\\)',
  comingSoon: 'soon',
  themeSettings: 'Theme settings',
  accent: 'Accent',
  mode: 'Mode',
  fontSize: 'Text size',
  accents: {
    violet: 'Violet',
    blue: 'Blue',
    teal: 'Teal',
    green: 'Green',
    amber: 'Amber',
    rose: 'Rose',
    mono: 'Mono',
  },
  modes: { system: 'System', light: 'Light', dark: 'Dark' },
  fontSizes: { sm: 'a', md: 'A', lg: 'A+' },
};

export const staticShellSource: ShellSource = {
  sections: () => STATIC_SECTIONS,
  text: () => STATIC_TEXT,
};

let active: ShellSource = staticShellSource;

export function useShellSource(source: ShellSource) {
  active = source;
}

export function shell(): ShellSource {
  return active;
}
