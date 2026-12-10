export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object') {
    if ('error' in e && typeof e.error === 'string') return e.error;
    if ('message' in e && typeof e.message === 'string') return e.message;
  }
  return String(e);
}
