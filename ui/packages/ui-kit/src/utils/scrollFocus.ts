import { FOCUSABLE } from './overlayFocus';

/** Attachment for a scrolling region: a keyboard can scroll it only while
 * something in it takes focus, so it takes focus itself when nothing does. */
export function focusableWhenScrolling(region: HTMLElement): () => void {
  const update = () => {
    const stuck =
      region.scrollHeight > region.clientHeight && region.querySelector(FOCUSABLE) === null;
    if (stuck) region.tabIndex = 0;
    else region.removeAttribute('tabindex');
  };
  const changes = new MutationObserver(update);
  changes.observe(region, { childList: true, subtree: true, characterData: true });
  const size = new ResizeObserver(update);
  size.observe(region);
  return () => {
    changes.disconnect();
    size.disconnect();
  };
}
