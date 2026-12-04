// Shared across every `Cell` instance, so a 50-row table with one typo'd
// `field` logs it once, not once per row.
const loggedPaths = new Set<string>();

export function logPathErrorOnce(field: string, msg: string) {
  if (loggedPaths.has(field)) return;
  loggedPaths.add(field);
  console.error(msg);
}

/** Test-only escape hatch — clears the dedup set between test cases. */
export function _resetPathErrorLogForTest() {
  loggedPaths.clear();
}
