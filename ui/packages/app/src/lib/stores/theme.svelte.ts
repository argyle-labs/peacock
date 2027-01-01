export type Accent = 'violet' | 'blue' | 'teal' | 'green' | 'amber' | 'rose' | 'mono';
export type Mode = 'dark' | 'light';
export type ModePreference = Mode | 'system';
export type FontSize = 'sm' | 'md' | 'lg';

export const ACCENTS: readonly Accent[] = ['violet', 'blue', 'teal', 'green', 'amber', 'rose', 'mono'];
export const MODE_PREFERENCES: readonly ModePreference[] = ['system', 'light', 'dark'];
export const FONT_SIZES: readonly { id: FontSize; px: number }[] = [
  { id: 'sm', px: 13 },
  { id: 'md', px: 15 },
  { id: 'lg', px: 17 },
];

export const THEME_KEYS = {
  accent: 'orca-accent',
  mode: 'orca-mode',
  fontSize: 'orca-font-size',
} as const;

const LIGHT_QUERY = '(prefers-color-scheme: light)';

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    if (v !== null && (allowed as readonly string[]).includes(v)) return v as T;
  } catch {
    return fallback;
  }
  return fallback;
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function systemMode(): Mode {
  try {
    return matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

let _accent = $state<Accent>(read(THEME_KEYS.accent, ACCENTS, 'violet'));
let _preference = $state<ModePreference>(read(THEME_KEYS.mode, MODE_PREFERENCES, 'system'));
let _system = $state<Mode>(systemMode());
let _fontSize = $state<FontSize>(
  read(
    THEME_KEYS.fontSize,
    FONT_SIZES.map(f => f.id),
    'md',
  ),
);

export function getAccent(): Accent {
  return _accent;
}
export function getModePreference(): ModePreference {
  return _preference;
}
export function getMode(): Mode {
  return _preference === 'system' ? _system : _preference;
}
export function getFontSize(): FontSize {
  return _fontSize;
}
export function fontSizePx(): number {
  return FONT_SIZES.find(f => f.id === _fontSize)?.px ?? 15;
}

export function setAccent(a: Accent) {
  _accent = a;
  write(THEME_KEYS.accent, a);
}

export function setModePreference(m: ModePreference) {
  _preference = m;
  write(THEME_KEYS.mode, m === 'system' ? null : m);
}

export function toggleMode() {
  setModePreference(getMode() === 'dark' ? 'light' : 'dark');
}

export function setFontSize(s: FontSize) {
  _fontSize = s;
  write(THEME_KEYS.fontSize, s);
}

export function watchSystemMode(): () => void {
  let mq: MediaQueryList;
  try {
    mq = matchMedia(LIGHT_QUERY);
  } catch {
    return () => undefined;
  }
  const sync = () => {
    _system = mq.matches ? 'light' : 'dark';
  };
  sync();
  mq.addEventListener('change', sync);
  return () => {
    mq.removeEventListener('change', sync);
  };
}
