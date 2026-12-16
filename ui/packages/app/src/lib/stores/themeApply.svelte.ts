import { getMode, getFontSize, FONT_SIZES } from '$lib/stores/theme.svelte';

// Mirror the resolved mode into <html> so token rules keyed on [data-mode]
// apply. Call from a $effect so store changes propagate.
export function applyThemeToDocument() {
  document.documentElement.setAttribute('data-mode', getMode());
  const px = FONT_SIZES.find(f => f.id === getFontSize())?.px ?? 15;
  document.documentElement.style.fontSize = `${px}px`;
}
