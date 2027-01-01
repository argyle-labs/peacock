import { fontSizePx, getAccent, getMode } from '$lib/stores/theme.svelte';

export function applyThemeToDocument() {
  const root = document.documentElement;
  root.setAttribute('data-accent', getAccent());
  root.setAttribute('data-mode', getMode());
  root.style.fontSize = `${String(fontSizePx())}px`;
}
