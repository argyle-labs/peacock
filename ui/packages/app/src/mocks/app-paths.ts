// Stub for SvelteKit's `$app/paths`; unit tests run without the Kit plugin or a base path.
export function resolve(route: string): string {
  return route;
}

export function asset(file: string): string {
  return file;
}
