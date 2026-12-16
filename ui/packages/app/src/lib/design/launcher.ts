import type { MediaProvider, MediaType } from '$lib/client/types.gen';
import { webUrl } from '$lib/notificationFeed';
import type { LauncherApp } from './types';

const VERBS: Record<MediaType, { verb: string; noun: string }> = {
  movies: { verb: 'Watch', noun: 'movies' },
  tv: { verb: 'Watch', noun: 'TV shows' },
  music: { verb: 'Listen to', noun: 'music' },
  podcasts: { verb: 'Listen to', noun: 'podcasts' },
  audiobooks: { verb: 'Listen to', noun: 'audiobooks' },
  ebooks: { verb: 'Read', noun: 'books' },
  comics: { verb: 'Read', noun: 'comics' },
};

function joined(words: string[]): string {
  return words.length < 2
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1) ?? ''}`;
}

export function purposeOf(types: MediaType[]): string {
  const byVerb = new Map<string, string[]>();
  for (const type of types) {
    const { verb, noun } = VERBS[type];
    byVerb.set(verb, [...(byVerb.get(verb) ?? []), noun]);
  }
  return [...byVerb].map(([verb, nouns]) => `${verb} ${joined(nouns)}`).join(' · ');
}

function displayName(identity: string): string {
  return identity.charAt(0).toUpperCase() + identity.slice(1).replaceAll('-', ' ');
}

export function toLauncherApps(providers: MediaProvider[]): LauncherApp[] {
  const apps = new Map<string, { url: string; types: MediaType[] }>();
  for (const p of providers) {
    const url = webUrl(p.endpoint);
    if (!p.roles.includes('served_by') || url === null) continue;
    const app = apps.get(p.name) ?? { url, types: [] };
    if (!app.types.includes(p.mediaType)) app.types.push(p.mediaType);
    apps.set(p.name, app);
  }
  return [...apps].map(([name, app]) => ({
    id: name,
    name: displayName(name),
    icon: name,
    purpose: purposeOf(app.types),
    url: app.url,
  }));
}
