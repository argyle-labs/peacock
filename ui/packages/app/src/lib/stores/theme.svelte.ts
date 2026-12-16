export type Mode = 'dark' | 'light';
export type ModePreference = Mode | 'system';
export type FontSize = 'sm' | 'md' | 'lg';

export const MODE_PREFERENCES: { id: ModePreference; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export const FONT_SIZES: { id: FontSize; label: string; symbol: string; px: number }[] = [
  { id: 'sm', label: 'Small', symbol: 'a', px: 13 },
  { id: 'md', label: 'Default', symbol: 'A', px: 15 },
  { id: 'lg', label: 'Large', symbol: 'A+', px: 17 },
];

const MODE_KEY = 'orca-mode';
const FONT_SIZE_KEY = 'orca-font-size';
const LIGHT_QUERY = '(prefers-color-scheme: light)';

function readPreference(): ModePreference {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === 'dark' || v === 'light') return v;
  } catch {
    /* SSR */
  }
  return 'system';
}

export function systemMode(): Mode {
  try {
    return matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function readFontSize(): FontSize {
  try {
    const v = localStorage.getItem(FONT_SIZE_KEY);
    if (v === 'sm' || v === 'md' || v === 'lg') return v;
  } catch {
    /* SSR */
  }
  return 'md';
}

let _preference = $state<ModePreference>(readPreference());
let _system = $state<Mode>(systemMode());
let _fontSize = $state<FontSize>(readFontSize());

export function getModePreference(): ModePreference {
  return _preference;
}
export function getMode(): Mode {
  return _preference === 'system' ? _system : _preference;
}
export function getFontSize(): FontSize {
  return _fontSize;
}

export function setModePreference(p: ModePreference) {
  _preference = p;
  try {
    if (p === 'system') localStorage.removeItem(MODE_KEY);
    else localStorage.setItem(MODE_KEY, p);
  } catch {
    /* SSR */
  }
}

export function nextModePreference(p: ModePreference): ModePreference {
  const i = MODE_PREFERENCES.findIndex(m => m.id === p);
  return MODE_PREFERENCES[(i + 1) % MODE_PREFERENCES.length]?.id ?? 'system';
}

export function followSystemMode(): () => void {
  const query = matchMedia(LIGHT_QUERY);
  const update = () => (_system = query.matches ? 'light' : 'dark');
  update();
  query.addEventListener('change', update);
  return () => {
    query.removeEventListener('change', update);
  };
}

export function setFontSize(s: FontSize) {
  _fontSize = s;
  try {
    localStorage.setItem(FONT_SIZE_KEY, s);
  } catch {
    /* SSR */
  }
}
