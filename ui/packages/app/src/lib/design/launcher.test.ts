import { describe, expect, it } from 'vitest';
import { mediaProviders } from '../../../e2e/journeys/fixtures';
import { purposeOf, toLauncherApps } from './launcher';

describe('launcher apps from media.list', () => {
  it('makes one tile per app that serves media, with a plain purpose and its link', () => {
    expect(toLauncherApps(mediaProviders)).toEqual([
      {
        id: 'plex',
        name: 'Plex',
        icon: 'plex',
        purpose: 'Watch movies and TV shows',
        url: 'http://192.0.2.12:32400/',
      },
      {
        id: 'audiobookshelf',
        name: 'Audiobookshelf',
        icon: 'audiobookshelf',
        purpose: 'Listen to audiobooks',
        url: 'http://192.0.2.12:13378/',
      },
      {
        id: 'komga',
        name: 'Komga',
        icon: 'komga',
        purpose: 'Read comics',
        url: 'http://192.0.2.12:25600/',
      },
    ]);
  });

  it('skips a provider without a web link', () => {
    expect(
      toLauncherApps([
        {
          name: 'jellyfin',
          mediaType: 'movies',
          roles: ['served_by'],
          capabilities: [],
          endpoint: '',
        },
        {
          name: 'x',
          mediaType: 'music',
          roles: ['served_by'],
          capabilities: [],
          endpoint: 'javascript:alert(1)',
        },
      ]),
    ).toEqual([]);
  });

  it('joins different verbs', () => {
    expect(purposeOf(['music', 'podcasts', 'ebooks'])).toBe(
      'Listen to music and podcasts · Read books',
    );
  });
});
