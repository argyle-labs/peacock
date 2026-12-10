interface Seen {
  id: string;
  last_seen_at?: number | null;
}

export function newestPerId<T extends Seen>(rows: T[]): T[] {
  const newest = new Map<string, T>();
  for (const row of rows) {
    const kept = newest.get(row.id);
    if (!kept || (row.last_seen_at ?? 0) > (kept.last_seen_at ?? 0)) newest.set(row.id, row);
  }
  return [...newest.values()];
}
