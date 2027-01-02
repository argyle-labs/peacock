// Stub for SvelteKit's `$app/paths`; unit tests run without the Kit plugin or a base path.
export function resolve(route: string, params: Record<string, string> = {}): string {
  return route.replace(/\[(\w+)\]/g, (_, name: string) => encodeURIComponent(params[name] ?? ''));
}
