import type { Accent, FontSize, ModePreference } from '$lib/stores/theme.svelte';

export interface ShellText {
  openNav: string;
  closeNav: string;
  toggleNavHint: string;
  navigation: string;
  themeSettings: string;
  accent: string;
  mode: string;
  fontSize: string;
  accents: Record<Accent, string>;
  modes: Record<ModePreference, string>;
  fontSizes: Record<FontSize, string>;
}

export interface ShellSource {
  text(): ShellText;
}

const STATIC_TEXT: ShellText = {
  openNav: 'Open navigation',
  closeNav: 'Close navigation',
  toggleNavHint: 'Toggle navigation (⌘\\)',
  navigation: 'Main',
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
  text: () => STATIC_TEXT,
};

let active: ShellSource = staticShellSource;

export function useShellSource(source: ShellSource) {
  active = source;
}

export function shell(): ShellSource {
  return active;
}
