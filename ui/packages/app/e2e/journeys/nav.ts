import type { NavItem, NavSection } from '../../src/lib/proposed/nav.ts';
import type { Target } from '../../src/lib/proposed/plan.ts';
import { addr, ref, txt, uid, type DesignHandlers } from './plans.ts';
import { facts, fact, page, row, rows } from './views.ts';

const APPS = [
  { name: 'audiobookshelf', routes: [['At home', 'http://192.0.2.50:13378']] },
  { name: 'jellyfin', routes: [['At home', 'http://192.0.2.31:8096']] },
];

const item = (
  id: string,
  label: string,
  icon: string,
  target: Target,
  children: NavItem[] = [],
): NavItem => ({
  id,
  label,
  icon,
  target,
  children,
});

const link = (id: string, label: string, target: Target) => item(id, label, '', target);

function sectionsFor(admin: boolean): NavSection[] {
  const all: { section: NavSection; admin: boolean }[] = [
    {
      admin: false,
      section: {
        id: 'everyone',
        label: 'Fleet',
        items: [
          item('systems', 'Systems', '🖧', { kind: 'systems', id: null }),
          item('actions', 'Actions', '✋', { kind: 'actions', id: null }),
          item('releases', 'Releases', '🚀', { kind: 'releases', id: null }),
        ],
      },
    },
    {
      admin: false,
      section: {
        id: 'media',
        label: 'Media',
        items: [
          item('apps', 'Your apps', '🔐', { kind: 'apps', id: null }),
          item('libraries', 'Libraries', '📚', { kind: 'libraries', id: null }),
          item('downloads', 'Downloads', '⬇', { kind: 'downloads', id: null }),
        ],
      },
    },
    {
      admin: true,
      section: {
        id: 'fleet',
        label: 'Operate',
        items: [
          item('topology', 'Topology', '🌳', { kind: 'topology', id: null }),
          item('services', 'Services', '🧩', { kind: 'service', id: null }),
          item('workloads', 'Workloads', '📦', { kind: 'workloads', id: null }),
          item('storage', 'Storage', '🗄', { kind: 'storage', id: null }, [
            link('storage-overview', 'Overview', { kind: 'storage', id: null }),
            link('storage-disks', 'Disks', { kind: 'disks', id: null }),
            link('storage-mounts', 'Mounts', { kind: 'mounts', id: null }),
            link('storage-replication', 'Replication', { kind: 'replication', id: null }),
          ]),
          item('network', 'Network', '🌐', { kind: 'routes', id: null }, [
            link('network-routes', 'Routes', { kind: 'routes', id: null }),
            link('network-interfaces', 'Interfaces', { kind: 'interfaces', id: null }),
            link('network-router', 'Router', { kind: 'router', id: null }),
            link('network-dns', 'DNS', { kind: 'dns', id: null }),
            link('network-migrate', 'Migrate', { kind: 'migrate', id: null }),
          ]),
          item('backups', 'Backups', '💾', { kind: 'backups', id: null }),
        ],
      },
    },
    {
      admin: true,
      section: {
        id: 'access',
        label: 'Access',
        items: [
          item('users', 'Users', '👥', { kind: 'users', id: null }),
          item('secrets', 'Secrets', '🔑', { kind: 'secrets', id: null }),
          item('plugins', 'Plugins', '🧰', { kind: 'plugins', id: null }),
          item('notifications', 'Notifications', '🔔', { kind: 'notifications', id: null }),
        ],
      },
    },
    {
      admin: true,
      section: {
        id: 'delivery',
        label: 'Delivery',
        items: [
          item('rollouts', 'Rollouts', '🛫', { kind: 'rollouts', id: null }),
          item('changes', 'Config changes', '🦦', { kind: 'changes', id: null }),
        ],
      },
    },
  ];
  return all.filter(s => admin || !s.admin).map(s => s.section);
}

export function navHandlers(isAdmin: () => boolean): DesignHandlers {
  return {
    'nav.view': () => ({ sections: sectionsFor(isAdmin()) }),
    'home.view': () => {
      const out = page({
        title: txt('Home'),
        subtitle: txt('Your apps'),
        headline: txt(`${String(APPS.length)} apps`),
        blocks: [
          rows(
            'apps',
            'Apps',
            APPS.map(a =>
              row({
                key: `home:${a.name}`,
                name: [{ ref: ref(uid(`app:${a.name}`), 'app', a.name) }],
                link: { kind: 'apps', id: null },
              }),
            ),
            'No apps are set up yet',
          ),
          ...(isAdmin()
            ? [
                facts('fleet', 'Fleet', [
                  fact('systems', 'Systems', txt('6')),
                  fact('running', 'Running workloads', txt('8 of 9')),
                ]),
              ]
            : []),
        ],
      });
      return out;
    },
    'account.credentials': () =>
      page({
        title: txt('Your apps'),
        subtitle: txt('How to sign in to each app, and the ways to reach it'),
        headline: txt(`${String(APPS.length)} apps`),
        blocks: APPS.map(a =>
          rows(
            `app-${a.name}`,
            a.name,
            [
              row({
                key: `${a.name}:sign-in`,
                name: txt('Sign in'),
                summary: txt('with your orca account operator'),
              }),
              ...a.routes.map(([label, url], i) =>
                row({
                  key: `${a.name}:route:${String(i)}`,
                  name: txt(label ?? ''),
                  summary: [addr(url ?? '')],
                }),
              ),
            ],
            'This app has no route yet',
          ),
        ),
      }),
    'nav.search'({ query }) {
      const term = query.trim().toLowerCase();
      const results = sectionsFor(isAdmin())
        .flatMap(section => section.items.map(i => ({ ...i, section: section.label })))
        .filter(i => !term || i.label.toLowerCase().includes(term))
        .sort(
          (a, b) =>
            Number(b.label.toLowerCase().startsWith(term)) -
            Number(a.label.toLowerCase().startsWith(term)),
        );
      return { results, empty: txt('No matching pages') };
    },
  };
}
