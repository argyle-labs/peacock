/** Props a test can hand to `render` and read back after a bound value changes. */
export function reactiveProps<T extends object>(initial: T): T {
  const props = $state(initial);
  return props;
}
