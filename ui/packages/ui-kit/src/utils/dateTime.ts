function pad(part: number, length = 2): string {
  return String(part).padStart(length, '0');
}

export function utcToLocalInput(value: string | null): string {
  if (value === null) return '';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return '';
  const date = `${pad(at.getFullYear(), 4)}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  return at.getSeconds() === 0 ? `${date}T${time}` : `${date}T${time}:${pad(at.getSeconds())}`;
}

export function localInputToUtc(input: string): string | null {
  const at = new Date(input);
  return Number.isNaN(at.getTime()) ? null : at.toISOString().replace('.000Z', 'Z');
}
