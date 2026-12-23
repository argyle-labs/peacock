import type { Verb } from './catalog';

export interface VerbItem {
  verb: Verb;
  href: string;
}

export interface VerbGroup {
  name: string;
  items: VerbItem[];
}

export function groupItems(items: VerbItem[], first: string | null = null): VerbGroup[] {
  const groups = new Map<string, VerbItem[]>();
  for (const item of items) {
    const list = groups.get(item.verb.group) ?? [];
    list.push(item);
    groups.set(item.verb.group, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => Number(b === first) - Number(a === first) || a.localeCompare(b))
    .map(([name, list]) => ({ name, items: list }));
}

export function firstSentence(text: string): string {
  const end = text.search(/\.(\s|$)/);
  return end < 0 ? text : text.slice(0, end + 1);
}

export function withQuery(path: string, query: Record<string, string>): string {
  const params = new URLSearchParams(query);
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
