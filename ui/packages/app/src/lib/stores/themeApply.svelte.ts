import { getMode, getFontSize, FONT_SIZES } from '$lib/stores/theme.svelte';

export function applyThemeToDocument() {
  document.documentElement.setAttribute('data-mode', getMode());
  const px = FONT_SIZES.find(f => f.id === getFontSize())?.px ?? 15;
  document.documentElement.style.fontSize = `${px}px`;
}
