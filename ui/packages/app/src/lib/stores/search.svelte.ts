let focusRequests = $state(0);
let closeRequests = $state(0);
let open = $state(false);

export function requestSearch(): void {
  focusRequests += 1;
}

export function requestSearchClose(): void {
  closeRequests += 1;
}

export function toggleSearch(): void {
  if (open) requestSearchClose();
  else requestSearch();
}

export function searchFocusRequests(): number {
  return focusRequests;
}

export function searchCloseRequests(): number {
  return closeRequests;
}

export function isSearchOpen(): boolean {
  return open;
}

export function setSearchOpen(next: boolean): void {
  open = next;
}
