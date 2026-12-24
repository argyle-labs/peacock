import type { TopologyNode, TopologyView } from '../../src/lib/proposed/page.ts';
import type { AllowedAction, Attention, Ref, Text, Uuid } from '../../src/lib/proposed/plan.ts';
import {
  addr,
  declared,
  deleteAction,
  editAction,
  fail,
  field,
  option,
  ref,
  status,
  SYSTEMS,
  t,
  text,
  txt,
  uid,
  writes,
  type ActionRegistry,
  type DesignHandlers,
  type PlanDraft,
} from './plans.ts';
import { fact, facts, OK, page, row, rows, stage, stages, tile } from './views.ts';
import { HOSTS } from './workloads.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const person = (name: string) => ref(uid(`person:${name}`), 'person', name);
const device = (name: string) => ref(uid(`device:${name}`), 'device', name);
const workloadRef = (name: string) => ref(uid(`workload:${name}`), 'workload', name);

interface Merge {
  key: string;
  title: string;
  state: 'held' | 'ready' | 'invalid' | 'scheduled' | 'applied';
  errors: string[];
}

interface Simple {
  id: string;
  title: Text;
  summary: Text;
  provider: string;
  tool: string;
  risk?: PlanDraft['risk'];
  role?: string;
  label: string;
  aria?: Text;
  intent?: AllowedAction['intent'];
  config?: string;
  done: Text;
  apply?: () => void;
}

export function fleetHandlers(actions: ActionRegistry, clock: () => Date): DesignHandlers {
  const now = () => clock().getTime();

  const simple = (s: Simple): AllowedAction =>
    actions.define({
      id: s.id,
      label: s.label,
      ariaLabel: s.aria ?? txt(s.label),
      intent: s.intent ?? 'secondary',
      plan: () => ({
        tool: s.tool,
        title: s.title,
        summary: s.summary,
        risk: s.risk ?? 'low',
        role: s.role ?? 'admin',
        changes: [
          {
            action: 'change',
            provider: s.provider,
            group: s.provider,
            target: s.id,
            subject: s.title,
            summary: s.summary,
          },
        ],
        config: s.config ? writes(s.config) : null,
      }),
      apply: () => {
        s.apply?.();
        return s.done;
      },
    });

  const node = (
    r: Ref,
    kindLabel: string,
    summary: Text,
    children: TopologyNode[] = [],
    s = OK,
  ): TopologyNode => ({ id: uid(`node:${r.id}`), ref: r, kindLabel, status: s, summary, children });

  const guest = (
    name: string,
    kind: string,
    summary: string,
    children: TopologyNode[] = [],
    s = OK,
  ) => node(workloadRef(name), kind, txt(summary), children, s);

  function tree(): TopologyNode[] {
    const frigg = node(HOSTS.frigg, 'Proxmox node', t`${addr('192.0.2.10')} · yggdrasil`, [
      guest('audiobookshelf', 'LXC', '2 cores · 2 GB'),
      guest('jellyfin', 'LXC', '4 cores · 4 GB'),
      node(HOSTS.baldur, 'VM', txt('Docker host'), [
        guest('sonarr', 'Docker container', 'group arr', [], status('no health check', 'warning')),
        guest('radarr', 'Docker container', 'group arr'),
      ]),
    ]);
    const loki = node(HOSTS.loki, 'Proxmox node', t`${addr('192.0.2.12')} · yggdrasil`, [
      guest('opnsense', 'VM', 'router and firewall'),
    ]);
    const thor = node(
      HOSTS.thor,
      'Proxmox node',
      t`${addr('192.0.2.11')} · yggdrasil`,
      [],
      status('91% disk', 'warning'),
    );
    const willow = node(SYSTEMS.willow, 'Storage server', txt('10GbE · shares'));
    const bragi = node(HOSTS.bragi, 'Workstation', txt('Podman'), [
      guest('whisper', 'Podman container', 'rootless'),
    ]);
    const hemlock = node(HOSTS.hemlock, 'Workstation', txt('dev machine'));
    const mint = node(HOSTS.mint, 'Mac', txt('Apple containers'), [
      guest('open-webui', 'Apple container', 'stopped', [], status('stopped', 'neutral')),
    ]);
    return [
      node(device('mikrotik'), 'Switch', txt('MikroTik · 10GbE uplink'), [
        frigg,
        loki,
        thor,
        willow,
        bragi,
        hemlock,
      ]),
      node(device('unifi-ap'), 'Access point', txt('UniFi · wifi'), [mint]),
      node(HOSTS.ronin, 'Cloud account', txt('Cloudflare'), [
        guest(
          'ronin-web',
          'Cloudflare Worker',
          'edge · update 1.4.2',
          [],
          status('update', 'info'),
        ),
      ]),
    ];
  }

  const find = (nodes: TopologyNode[], id: Uuid): TopologyNode | null => {
    for (const n of nodes) {
      if (n.id === id || n.ref.id === id) return n;
      const hit = find(n.children, id);
      if (hit) return hit;
    }
    return null;
  };

  const topologyAttention = (): Attention[] => [
    {
      id: uid('attention:topology:thor'),
      health: 'warn',
      title: t`${HOSTS.thor} uses 91% of its disk`,
      cause: txt('Old backups and container images fill the root disk.'),
      actions: [
        simple({
          id: 'topology:thor:free',
          label: 'Free space',
          aria: t`Free space on ${HOSTS.thor}`,
          intent: 'primary',
          title: t`Free space on ${HOSTS.thor}`,
          summary: txt('Prunes unused images and keeps the last 10 local backups'),
          provider: 'proxmox',
          tool: 'host.prune',
          done: t`${HOSTS.thor} has 38% free`,
        }),
      ],
      target: { kind: 'topology', id: uid(`node:${HOSTS.thor.id}`) },
    },
  ];

  const backupsState = { pruned: false, haLast: now() - 4 * DAY };
  const changes: { drift: boolean; merges: Merge[] } = {
    drift: true,
    merges: [
      { key: '44', title: 'Merge 44: ronin container on Cloudflare', state: 'held', errors: [] },
      {
        key: '43',
        title: 'Merge 43: home-assistant memory to 4 GB',
        state: 'scheduled',
        errors: [],
      },
      { key: '42', title: 'Merge 42: add sonarr to baldur', state: 'applied', errors: [] },
    ],
  };

  return {
    'topology.view'({ filterId }): TopologyView {
      const roots = tree();
      const focus = filterId ? find(roots, filterId) : null;
      const filters = [
        { id: null, label: txt('Everything'), current: focus === null },
        ...[HOSTS.frigg, HOSTS.loki, HOSTS.baldur, HOSTS.ronin].map(r => ({
          id: uid(`node:${r.id}`),
          label: t`${r}`,
          current: focus?.ref.id === r.id,
        })),
      ];
      const attention = topologyAttention();
      return {
        health: 'warn',
        headline: txt('1 needs attention · 3 Proxmox nodes, 6 machines, 1 cloud account'),
        attention,
        filters,
        roots: focus ? [focus] : roots,
      };
    },
    'topology.node'({ nodeId }) {
      const n = find(tree(), nodeId);
      if (!n) return fail(404, 'not_found', 'This node is not in the topology');
      const isWorkload = n.ref.kind === 'workload';
      const isSystem = n.ref.kind === 'system';
      return page({
        title: t`${n.ref}`,
        subtitle: txt(n.kindLabel),
        headline: txt(n.status.label),
        blocks: [
          facts('facts', 'Details', [
            fact('kind', 'Kind', txt(n.kindLabel)),
            fact('summary', 'Summary', n.summary),
            fact(
              'children',
              'Runs',
              txt(
                n.children.length ? n.children.map(c => c.ref.name).join(', ') : 'Nothing below it',
              ),
            ),
          ]),
        ],
        actions: [
          ...(isWorkload
            ? [
                actions.define({
                  id: `${n.id}:open`,
                  label: 'Open workload',
                  ariaLabel: t`Open workload ${n.ref}`,
                  link: { kind: 'workload', id: n.ref.id },
                }),
              ]
            : []),
          ...(isSystem
            ? [
                actions.define({
                  id: `${n.id}:storage`,
                  label: 'Open in Storage',
                  ariaLabel: t`Open ${n.ref} in Storage`,
                  link: { kind: 'storage', id: n.ref.id },
                }),
                actions.define({
                  id: `${n.id}:workloads`,
                  label: 'Open its workloads',
                  ariaLabel: t`Open the workloads of ${n.ref}`,
                  link: { kind: 'workloads', id: n.ref.id },
                }),
              ]
            : []),
          actions.define({
            id: `${n.id}:focus`,
            label: 'Show only this',
            ariaLabel: t`Show only ${n.ref}`,
            link: { kind: 'topology', id: n.id },
          }),
        ],
      });
    },

    'backup.overview'() {
      const ha = workloadRef('home-assistant');
      const stale = now() - backupsState.haLast > 2 * DAY;
      const runHa = simple({
        id: 'backup:ha:run',
        label: 'Back up now',
        aria: t`Back up ${ha} now`,
        intent: stale ? 'secondary' : 'primary',
        title: t`Back up ${ha} now`,
        summary: t`Home Assistant writes a native backup to ${SYSTEMS.maple} and orca verifies its checksum`,
        provider: 'homeassistant',
        tool: 'backup.run',
        done: t`${ha} is backed up and verified`,
        apply: () => {
          backupsState.haLast = now();
        },
      });
      const prune = simple({
        id: 'backup:maple:prune',
        label: 'Prune to the last 10',
        aria: t`Prune ${SYSTEMS.maple} to the last 10 snapshots`,
        intent: 'primary',
        title: t`Prune ${SYSTEMS.maple}`,
        summary: txt('Keeps the last 10 snapshots of every group, then runs garbage collection'),
        provider: 'pbs',
        tool: 'backup.prune',
        risk: 'medium',
        done: t`${SYSTEMS.maple} is at 61%`,
        apply: () => {
          backupsState.pruned = true;
        },
      });
      const attention: Attention[] = stale
        ? [
            {
              id: uid('attention:backup:ha'),
              health: 'critical',
              title: t`${ha} was last backed up 4 days ago`,
              cause: backupsState.pruned
                ? txt('The datastore has room again; run the backup.')
                : t`${SYSTEMS.maple} datastore is 96% full; the last 3 nightly runs failed`,
              actions: backupsState.pruned ? [runHa] : [prune, runHa],
              target: { kind: 'backups', id: null },
            },
          ]
        : [];
      const restore = (name: string) =>
        actions.define({
          id: `backup:${name}:restore`,
          label: 'Restore',
          ariaLabel: t`Restore ${workloadRef(name)}`,
          intent: 'destructive',
          form: {
            title: t`Restore ${workloadRef(name)}`,
            fields: [
              field({
                id: 'snapshot',
                label: 'Snapshot',
                kind: 'select',
                value: '',
                required: true,
                options: [
                  option('s1', 'Last night · checksum verified'),
                  option('s2', '2 nights ago · checksum verified'),
                  option('s3', 'A week ago · checksum verified'),
                ],
              }),
            ],
          },
          plan: values => ({
            tool: 'backup.restore',
            title: t`Restore ${workloadRef(name)}`,
            summary: txt(
              `From snapshot ${text(values, 'snapshot')}; orca snapshots the current state first`,
            ),
            risk: 'destructive',
            role: 'admin',
            changes: [
              {
                action: 'add',
                provider: 'pbs',
                group: 'Safety',
                target: `${name}/pre`,
                subject: txt(name),
                summary: txt('Snapshot of the current state'),
              },
              {
                action: 'change',
                provider: 'pbs',
                group: 'Restore',
                target: `${name}/restore`,
                subject: txt(name),
                summary: txt('Disk and config replaced from the backup'),
              },
            ],
            confirmation: {
              kind: 'typed',
              phrase: name,
              prompt: txt('Type the workload name to confirm:'),
            },
            rollback: txt('Rollback: the safety snapshot is restored.'),
          }),
          apply: () => t`${workloadRef(name)} is restored`,
        });
      const covered = (name: string, how: string, last: string, verified = true) =>
        row({
          key: `coverage:${name}`,
          name: t`${workloadRef(name)}`,
          summary: txt(`${how} · ${last}`),
          status: verified ? status('verified', 'success') : status('failing', 'error'),
          source: declared(`backups/${name}.toml`, '19ab3c0', now() - 20 * DAY),
          actions: [restore(name)],
        });
      return page({
        title: txt('Backups'),
        subtitle: txt('What is backed up, how, where, and when it was last verified'),
        tiles: [
          tile(
            'protected',
            'Protected',
            txt(stale ? '7 of 8' : '8 of 8'),
            stale ? 'critical' : 'ok',
          ),
          tile('verified', 'Last verify', txt('2 hours ago')),
          tile('datastores', 'Datastores', txt('2')),
        ],
        attention,
        blocks: [
          rows(
            'coverage',
            'Coverage',
            [
              covered('audiobookshelf', 'vzdump nightly to maple', 'last night'),
              covered('jellyfin', 'vzdump nightly to maple', 'last night'),
              covered('baldur', 'vzdump weekly to maple', '3 days ago'),
              covered('opnsense', 'config export nightly to willow', 'last night'),
              covered(
                'home-assistant',
                'native backup nightly to maple',
                stale ? '4 days ago' : 'just now',
                !stale,
              ),
            ],
            'Nothing is backed up yet',
          ),
          rows(
            'datastores',
            'Datastores',
            [
              row({
                key: 'ds:maple',
                name: t`${SYSTEMS.maple} · pbs`,
                summary: txt('Dedup, verify weekly, keep the last 10'),
                progress: backupsState.pruned
                  ? { percent: 61, label: txt('2.4 TB of 4 TB') }
                  : { percent: 96, label: txt('3.8 TB of 4 TB') },
                status: backupsState.pruned ? OK : status('almost full', 'error'),
                actions: [prune],
              }),
              row({
                key: 'ds:willow',
                name: t`${SYSTEMS.willow} · share`,
                summary: txt('Config exports'),
                progress: { percent: 41, label: txt('410 GB of 1 TB') },
                status: OK,
              }),
            ],
            'No datastores',
          ),
          rows(
            'jobs',
            'Jobs',
            [
              row({
                key: 'job:nightly',
                name: txt('nightly vzdump'),
                summary: txt('Every night at 02:00 · 4 workloads → maple'),
                status: stale ? status('failed 3 times', 'error') : OK,
                source: declared('backups/jobs/nightly.toml', '19ab3c0', now() - 20 * DAY),
                actions: [
                  editAction(actions, {
                    id: 'job:nightly',
                    noun: 'job',
                    name: txt('nightly vzdump'),
                    provider: 'pbs',
                    tool: 'backup.job.upsert',
                    fields: [
                      field({
                        id: 'schedule',
                        label: 'Schedule (cron)',
                        kind: 'text',
                        value: '0 2 * * *',
                        required: true,
                      }),
                    ],
                    save: () => undefined,
                    risk: 'low',
                  }),
                ],
              }),
              row({
                key: 'job:verify',
                name: txt('weekly verify'),
                summary: txt('Sundays · every snapshot on maple'),
                status: OK,
                source: declared('backups/jobs/verify.toml', '19ab3c0', now() - 20 * DAY),
              }),
            ],
            'No jobs',
          ),
        ],
      });
    },

    'account.overview'() {
      const apps = ['Audiobookshelf', 'Jellyfin', 'Plex'];
      const people = [
        {
          p: person('operator'),
          role: 'admin',
          apps: { Audiobookshelf: 'admin', Jellyfin: 'admin', Plex: 'admin' } as Record<
            string,
            string
          >,
        },
        {
          p: person('maria'),
          role: 'user',
          apps: { Audiobookshelf: 'user', Jellyfin: 'user' } as Record<string, string>,
        },
        { p: person('sam'), role: 'guest', apps: { Jellyfin: 'guest' } as Record<string, string> },
      ];
      const access = (x: (typeof people)[number]) =>
        editAction(actions, {
          id: `access:${x.p.id}`,
          noun: 'access of',
          name: t`${x.p}`,
          provider: 'orca',
          tool: 'account.grant',
          fields: apps.map(a =>
            field({
              id: a,
              label: a,
              kind: 'select',
              value: x.apps[a] ?? 'none',
              required: true,
              options: [
                option('none', 'No access'),
                option('guest', 'Guest'),
                option('user', 'User'),
                option('admin', 'Admin'),
              ],
            }),
          ),
          save: values => {
            for (const a of apps) x.apps[a] = text(values, a);
          },
          risk: 'low',
          rollback: txt('Rollback: every app returns to its previous access.'),
        });
      const orphan = ref(uid('app-account:plex:tv'), 'person', 'tv-livingroom');
      const attention: Attention[] = [
        {
          id: uid('attention:account:tv'),
          health: 'warn',
          title: t`Plex has an account ${orphan} with no orca person`,
          cause: txt('It was made in Plex directly, so orca cannot manage its access.'),
          actions: [
            actions.define({
              id: 'account:tv:link',
              label: 'Link to a person',
              ariaLabel: t`Link ${orphan} to a person`,
              intent: 'primary',
              form: {
                title: t`Link ${orphan} to a person`,
                fields: [
                  field({
                    id: 'person',
                    label: 'Person',
                    kind: 'select',
                    value: '',
                    required: true,
                    options: people.map(x => option(x.p.id, t`${x.p}`)),
                  }),
                ],
              },
              plan: () => ({
                tool: 'account.link',
                title: t`Link ${orphan}`,
                summary: txt(
                  'The Plex account becomes part of the person; their grants apply to it',
                ),
                risk: 'low',
                role: 'admin',
                changes: [
                  {
                    action: 'change',
                    provider: 'plex',
                    group: 'Users · plex',
                    target: 'plex/tv',
                    subject: t`${orphan}`,
                    summary: txt('Linked to the person'),
                  },
                ],
                config: writes('people/accounts.toml'),
              }),
            }),
            deleteAction(actions, {
              id: 'account:tv',
              noun: 'Plex account',
              name: t`${orphan}`,
              provider: 'plex',
              tool: 'account.delete',
              remove: () => undefined,
            }),
          ],
          target: { kind: 'users', id: null },
        },
      ];
      return page({
        title: txt('Users'),
        subtitle: txt('People in orca and their access in every app'),
        attention,
        blocks: [
          rows(
            'people',
            'People',
            people.map(x =>
              row({
                key: x.p.id,
                name: t`${x.p}`,
                summary: txt(`orca ${x.role}`),
                badges: Object.entries(x.apps).map(([a, level]) =>
                  status(`${a} · ${level}`, 'info'),
                ),
                source: declared('people/people.toml', '0b7d2e4', now() - 9 * DAY),
                actions: [
                  access(x),
                  simple({
                    id: `access:${x.p.id}:link`,
                    label: 'Send a sign-in link',
                    aria: t`Send a sign-in link to ${x.p}`,
                    title: t`Send a sign-in link to ${x.p}`,
                    summary: txt('A one-time link by email; it expires in 24 hours'),
                    provider: 'orca',
                    tool: 'auth.invite.create',
                    done: t`${x.p} has a sign-in link`,
                  }),
                ],
              }),
            ),
            'No people yet',
            [
              actions.define({
                id: 'people:add',
                label: 'Add a person',
                form: {
                  title: 'Add a person',
                  fields: [
                    field({
                      id: 'username',
                      label: 'Username',
                      kind: 'text',
                      value: '',
                      required: true,
                    }),
                    field({ id: 'email', label: 'Email', kind: 'text', value: '', masked: true }),
                    ...apps.map(a =>
                      field({
                        id: a,
                        label: a,
                        kind: 'select',
                        value: 'none',
                        options: [option('none', 'No access'), option('user', 'User')],
                      }),
                    ),
                  ],
                },
                plan: values => {
                  const name = text(values, 'username');
                  if (!/^[a-z][a-z0-9._-]{1,31}$/.test(name))
                    return fail(
                      422,
                      'invalid',
                      'A username is 2 to 32 lowercase letters, digits, dots or dashes.',
                      'username',
                    );
                  const granted = apps.filter(a => text(values, a) !== 'none');
                  return {
                    tool: 'account.create',
                    title: t`Add ${name}`,
                    summary: txt(`orca person plus ${String(granted.length)} app accounts`),
                    risk: 'low',
                    role: 'admin',
                    changes: [
                      {
                        action: 'add',
                        provider: 'orca',
                        group: 'People · orca',
                        target: `people/${name}`,
                        subject: txt(name),
                        summary: txt('orca person with SSO'),
                      },
                      ...granted.map(a => ({
                        action: 'add' as const,
                        provider: a.toLowerCase(),
                        group: `Users · ${a.toLowerCase()}`,
                        target: `${a}/${name}`,
                        subject: txt(name),
                        summary: txt(`${a} account, signs in with orca`),
                      })),
                    ],
                    config: writes('people/people.toml'),
                  };
                },
              }),
            ],
          ),
          rows(
            'apps',
            'Apps',
            apps.map(a =>
              row({
                key: `app:${a}`,
                name: txt(a),
                summary: txt(
                  a === 'Plex' ? 'Plex accounts, linked by email' : 'Signs in with orca (OIDC)',
                ),
                status: OK,
              }),
            ),
            'No apps with users',
          ),
        ],
      });
    },

    'library.overview'() {
      const scan = (name: string) =>
        simple({
          id: `library:${name}:scan`,
          label: 'Scan',
          aria: txt(`Scan ${name}`),
          title: txt(`Scan ${name}`),
          summary: txt('Finds new and changed files'),
          provider: 'library',
          tool: 'library.scan',
          done: txt(`${name} is scanning`),
        });
      const lib = (name: string, app: string, summary: string) =>
        row({
          key: `library:${name}`,
          name: txt(name),
          summary: txt(`${app} · ${summary}`),
          status: OK,
          source: declared(`libraries/${name.toLowerCase()}.toml`, '5e2a910', now() - 14 * DAY),
          actions: [scan(name)],
        });
      return page({
        title: txt('Libraries'),
        subtitle: txt('Every media library, whichever app serves it'),
        attention: [
          {
            id: uid('attention:library:gaps'),
            health: 'warn',
            title: txt('Audiobooks: 2 series have missing books'),
            cause: txt('The Expanse is missing books 4 and 7; Discworld is missing book 12.'),
            actions: [
              simple({
                id: 'library:gaps:search',
                label: 'Search for the missing books',
                intent: 'primary',
                title: txt('Search for 3 missing books'),
                summary: txt('Adds them to Wanted and searches every indexer'),
                provider: 'acquire',
                tool: 'acquire.want',
                done: txt('3 books are wanted and searching'),
              }),
            ],
            target: { kind: 'libraries', id: null },
          },
        ],
        blocks: [
          rows(
            'libraries',
            'Libraries',
            [
              lib('Audiobooks', 'Audiobookshelf', '1,204 books · 86 series'),
              lib('Books', 'Komga', '3,410 books'),
              lib('Films', 'Jellyfin', '812 films'),
              lib('Series', 'Jellyfin', '96 series · 4,120 episodes'),
              lib('Music', 'Navidrome', '22,018 tracks'),
            ],
            'No libraries yet',
          ),
        ],
      });
    },

    'acquire.overview'() {
      const stuck = workloadRef('The Expanse 7');
      return page({
        title: txt('Downloads'),
        subtitle: txt('Wanted items, the download queue and the download clients'),
        tiles: [
          tile('downloading', 'Downloading', txt('2')),
          tile('wanted', 'Wanted', txt('14')),
          tile('stuck', 'Stuck', txt('1'), 'warn'),
        ],
        attention: [
          {
            id: uid('attention:acquire:stuck'),
            health: 'warn',
            title: txt('The Expanse 7 has waited 3 days at 0%'),
            cause: txt('The only release has no seeders.'),
            actions: [
              simple({
                id: 'acquire:stuck:retry',
                label: 'Blocklist and search again',
                aria: t`Blocklist ${stuck} and search again`,
                intent: 'primary',
                title: txt('Blocklist the release and search again'),
                summary: txt('LazyLibrarian skips this release and searches every indexer'),
                provider: 'lazylibrarian',
                tool: 'acquire.blocklist',
                done: txt('A new search is running'),
              }),
            ],
            target: { kind: 'downloads', id: null },
          },
          {
            id: uid('attention:acquire:incomplete'),
            health: 'warn',
            title: txt('sabnzbd writes incomplete downloads to a network share'),
            cause: txt('Unpacking over NFS is slow and leaves partial files on willow.'),
            actions: [
              simple({
                id: 'acquire:incomplete:move',
                label: 'Use a local disk',
                intent: 'primary',
                title: txt('Move incomplete downloads to a local disk'),
                summary: t`Incomplete path becomes ${addr('/var/lib/sabnzbd/incomplete')} on ${HOSTS.baldur}`,
                provider: 'sabnzbd',
                tool: 'download.paths',
                config: 'downloads/sabnzbd.toml',
                done: txt('sabnzbd uses a local disk for incomplete downloads'),
              }),
            ],
            target: { kind: 'downloads', id: null },
          },
        ],
        blocks: [
          rows(
            'queue',
            'Queue',
            [
              row({
                key: 'q:dune',
                name: txt('Dune Messiah'),
                summary: txt('Audiobook · qBittorrent'),
                progress: { percent: 64, label: txt('64% · 12 min left') },
                status: status('downloading', 'info'),
              }),
              row({
                key: 'q:arrival',
                name: txt('Arrival (2016)'),
                summary: txt('Film · sabnzbd'),
                progress: { percent: 22, label: txt('22% · 40 min left') },
                status: status('downloading', 'info'),
              }),
              row({
                key: 'q:expanse',
                name: txt('The Expanse 7'),
                summary: txt('Audiobook · qBittorrent'),
                progress: { percent: 0, label: txt('0% · no seeders') },
                status: status('stuck', 'warning'),
              }),
            ],
            'Nothing is downloading',
          ),
          rows(
            'clients',
            'Download clients',
            [
              row({
                key: 'c:qbt',
                name: txt('qBittorrent'),
                summary: t`on ${HOSTS.baldur} · listens on the VPN forwarded port`,
                status: OK,
                badges: [status('port matches VPN', 'success')],
              }),
              row({
                key: 'c:sab',
                name: txt('sabnzbd'),
                summary: t`on ${HOSTS.baldur} · 2 Usenet servers`,
                status: status('incomplete on NFS', 'warning'),
              }),
            ],
            'No download clients',
          ),
        ],
      });
    },

    'notify.overview'() {
      const channel = (name: string, summary: string, healthy: boolean) =>
        row({
          key: `channel:${name}`,
          name: t`${ref(uid(`channel:${name}`), 'channel', name)}`,
          summary: txt(summary),
          status: healthy ? OK : status('failing', 'error'),
          source: declared(`notify/channels/${name}.toml`, '2c81f44', now() - 30 * DAY),
          actions: [
            simple({
              id: `channel:${name}:test`,
              label: 'Send a test',
              aria: txt(`Send a test to ${name}`),
              title: txt(`Send a test to ${name}`),
              summary: txt('One test notification'),
              provider: 'notify',
              tool: 'notify.send',
              done: txt(`A test went to ${name}`),
            }),
            deleteAction(actions, {
              id: `channel:${name}`,
              noun: 'channel',
              name: txt(name),
              provider: 'notify',
              tool: 'notify.target.delete',
              remove: () => undefined,
            }),
          ],
        });
      const replace = actions.define({
        id: 'channel:email:password',
        label: 'Replace the SMTP password',
        intent: 'primary',
        form: {
          title: 'Replace the SMTP password',
          fields: [
            field({
              id: 'password',
              label: 'SMTP password',
              kind: 'secret',
              value: '',
              required: true,
              help: txt('Stored in the orca secret store as notify/email.smtp'),
            }),
          ],
        },
        plan: values =>
          text(values, 'password').length < 8
            ? fail(422, 'invalid', 'A password has at least 8 characters.', 'password')
            : {
                tool: 'secrets.put',
                title: txt('Replace the SMTP password'),
                summary: txt(
                  'The secret notify/email.smtp gets a new value; the email channel reads it on its next send',
                ),
                risk: 'medium',
                role: 'admin',
                changes: [
                  {
                    action: 'change',
                    provider: 'secrets',
                    group: 'Secrets',
                    target: 'notify/email.smtp',
                    subject: txt('notify/email.smtp'),
                    summary: txt('New value, stored encrypted'),
                  },
                ],
              },
      });
      return page({
        title: txt('Notifications'),
        subtitle: txt('Where orca sends alerts and which events go where'),
        attention: [
          {
            id: uid('attention:notify:email'),
            health: 'warn',
            title: txt('The email channel cannot sign in to SMTP'),
            cause: txt('The SMTP server refuses the stored password since 2 days ago.'),
            actions: [replace],
            target: { kind: 'notifications', id: null },
          },
        ],
        blocks: [
          rows(
            'channels',
            'Channels',
            [
              channel('ntfy-ops', 'ntfy topic ops', true),
              channel('email', 'Email to the operator', false),
              channel('phone', 'Home Assistant mobile app', true),
            ],
            'No channels',
          ),
          rows(
            'rules',
            'Rules',
            [
              row({
                key: 'rule:backup',
                name: txt('Backups fail'),
                summary: txt('→ ntfy-ops'),
                source: declared('notify/rules.toml', '2c81f44', now() - 30 * DAY),
              }),
              row({
                key: 'rule:smart',
                name: txt('A disk reports SMART warnings'),
                summary: txt('→ ntfy-ops, email'),
                source: declared('notify/rules.toml', '2c81f44', now() - 30 * DAY),
              }),
              row({
                key: 'rule:held',
                name: txt('A plan is held for approval'),
                summary: txt('→ email, phone'),
                source: declared('notify/rules.toml', '2c81f44', now() - 30 * DAY),
              }),
            ],
            'No rules',
          ),
        ],
      });
    },

    'secret.overview'() {
      const secret = (name: string, kind: string, users: string, rotated: string, due: boolean) => {
        const r = ref(uid(`secret:${name}`), 'secret', name);
        return row({
          key: `secret:${name}`,
          name: t`${r}`,
          summary: txt(`${kind} · used by ${users}`),
          status: due ? status('rotation due', 'warning') : status(`rotated ${rotated}`, 'success'),
          source: declared('secrets/refs.toml', '88f0d1c', now() - 12 * DAY),
          actions: [
            simple({
              id: `secret:${name}:rotate`,
              label: 'Rotate',
              aria: t`Rotate ${r}`,
              intent: due ? 'primary' : 'secondary',
              title: t`Rotate ${r}`,
              summary: txt(
                `orca mints a new value with the provider, updates ${users}, then revokes the old one`,
              ),
              provider: 'secrets',
              tool: 'account.rotate',
              risk: 'medium',
              done: t`${r} is rotated`,
            }),
            actions.define({
              id: `secret:${name}:replace`,
              label: 'Replace value',
              ariaLabel: t`Replace the value of ${r}`,
              form: {
                title: t`Replace the value of ${r}`,
                fields: [
                  field({
                    id: 'value',
                    label: 'New value',
                    kind: 'secret',
                    value: '',
                    required: true,
                  }),
                ],
              },
              plan: values =>
                text(values, 'value') === ''
                  ? fail(422, 'invalid', 'Enter the new value.', 'value')
                  : {
                      tool: 'secrets.put',
                      title: t`Replace the value of ${r}`,
                      summary: txt(`${users} read the new value on their next use`),
                      risk: 'medium',
                      role: 'admin',
                      changes: [
                        {
                          action: 'change',
                          provider: 'secrets',
                          group: 'Secrets',
                          target: name,
                          subject: t`${r}`,
                          summary: txt('New value, stored encrypted'),
                        },
                      ],
                    },
            }),
          ],
        });
      };
      const ronin = ref(uid('secret:cloudflare/ronin.api'), 'secret', 'cloudflare/ronin.api');
      return page({
        title: txt('Secrets'),
        subtitle: txt(
          'Secret references, who uses them and when they were rotated; values stay in the secret store',
        ),
        attention: [
          {
            id: uid('attention:secret:ronin'),
            health: 'warn',
            title: t`${ronin} expires in 6 days`,
            cause: txt('Cloudflare API tokens for ronin are issued for 90 days.'),
            actions: [
              simple({
                id: 'secret:ronin:rotate-now',
                label: 'Rotate now',
                aria: t`Rotate ${ronin} now`,
                intent: 'primary',
                title: t`Rotate ${ronin}`,
                summary: txt(
                  'orca mints a new token with Cloudflare, updates the ronin workloads, then revokes the old one',
                ),
                provider: 'cloudflare',
                tool: 'account.rotate',
                risk: 'medium',
                done: t`${ronin} is rotated`,
              }),
            ],
            target: { kind: 'secrets', id: null },
          },
        ],
        blocks: [
          rows(
            'secrets',
            'Secrets',
            [
              secret('cloudflare/ronin.api', 'API token', 'ronin-web', '84 days ago', true),
              secret('adguard.api', 'API key', 'route realizer', '12 days ago', false),
              secret('notify/email.smtp', 'Password', 'email channel', '200 days ago', false),
              secret('audiobookshelf.admin', 'Password', 'audiobookshelf', '30 days ago', false),
            ],
            'No secrets yet',
          ),
        ],
      });
    },

    'plugin.overview'() {
      const plugin = (
        name: string,
        version: string,
        seams: string,
        s = status('loaded', 'success'),
      ) =>
        row({
          key: `plugin:${name}`,
          name: txt(name),
          summary: txt(`${version} · implements ${seams}`),
          status: s,
          link: { kind: 'plugin', id: uid(`plugin:${name}`) },
        });
      return page({
        title: txt('Plugins'),
        subtitle: txt(
          'Each plugin implements typed seams; its private settings live in a protected store',
        ),
        attention: [
          {
            id: uid('attention:plugin:mylar3'),
            health: 'warn',
            title: txt('mylar3 0.3.2 brings 18 tools outside the seams'),
            cause: txt('orca loads only seam implementations; 0.4.0 implements the acquire seam.'),
            actions: [
              simple({
                id: 'plugin:mylar3:update',
                label: 'Update to 0.4.0',
                intent: 'primary',
                title: txt('Update mylar3 to 0.4.0'),
                summary: txt('Installs the seam-only release and restarts the plugin'),
                provider: 'plugins',
                tool: 'plugin.update',
                config: 'plugins/mylar3.toml',
                done: txt('mylar3 0.4.0 is loaded'),
              }),
            ],
            target: { kind: 'plugins', id: null },
          },
        ],
        blocks: [
          rows(
            'plugins',
            'Plugins',
            [
              plugin('audiobookshelf', '0.4.1', 'account, library, service'),
              plugin('proxmox', '0.9.0', 'workload, host, cluster, storage, backup'),
              plugin('docker', '0.6.2', 'workload'),
              plugin('caddy', '0.5.0', 'proxy, certificates'),
              plugin('opnsense', '0.7.1', 'network, dns'),
              plugin('cloudflare', '0.1.0', 'workload, dns, storage'),
              plugin('mylar3', '0.3.2', 'acquire (partial)', status('18 tools refused', 'warning')),
            ],
            'No plugins',
          ),
        ],
      });
    },

    'plugin.view'({ pluginId }) {
      if (pluginId !== uid('plugin:audiobookshelf')) {
        const known = ['proxmox', 'docker', 'caddy', 'opnsense', 'cloudflare', 'mylar3'].find(
          n => uid(`plugin:${n}`) === pluginId,
        );
        if (!known) return fail(404, 'not_found', 'This plugin is not installed');
        return page({
          title: txt(known),
          subtitle: txt('Plugin'),
          blocks: [
            rows('store', 'Protected settings', [], 'This plugin keeps no private settings'),
          ],
        });
      }
      const entry = (key: string, label: string, set: boolean, changed: string) =>
        row({
          key: `store:${key}`,
          name: txt(label),
          summary: txt(set ? `Set · changed ${changed}` : 'Empty'),
          status: set ? status('set', 'success') : status('empty', 'neutral'),
          actions: [
            actions.define({
              id: `store:${key}:set`,
              label: set ? 'Replace' : 'Set',
              ariaLabel: txt(`${set ? 'Replace' : 'Set'} ${label}`),
              form: {
                title: `${set ? 'Replace' : 'Set'} ${label}`,
                fields: [
                  field({
                    id: 'value',
                    label,
                    kind: 'secret',
                    value: '',
                    required: true,
                    help: txt('Only the audiobookshelf plugin can read this value'),
                  }),
                ],
              },
              plan: values =>
                text(values, 'value') === ''
                  ? fail(422, 'invalid', 'Enter a value.', 'value')
                  : {
                      tool: 'plugin.store.put',
                      title: txt(`${set ? 'Replace' : 'Set'} ${label}`),
                      summary: txt('Stored encrypted in the plugin store of audiobookshelf'),
                      risk: 'low',
                      role: 'admin',
                      changes: [
                        {
                          action: set ? 'change' : 'add',
                          provider: 'audiobookshelf',
                          group: 'Plugin store · audiobookshelf',
                          target: key,
                          subject: txt(label),
                          summary: txt('New value'),
                        },
                      ],
                    },
            }),
            ...(set
              ? [
                  deleteAction(actions, {
                    id: `store:${key}`,
                    noun: 'setting',
                    name: txt(label),
                    provider: 'audiobookshelf',
                    tool: 'plugin.store.delete',
                    remove: () => undefined,
                  }),
                ]
              : []),
          ],
        });
      return page({
        title: txt('audiobookshelf'),
        subtitle: txt('Plugin 0.4.1 · implements account, library and service'),
        blocks: [
          facts('facts', 'Plugin', [
            fact('version', 'Version', txt('0.4.1')),
            fact('seams', 'Seams', txt('account, library, service')),
            fact('instances', 'Instances', t`audiobookshelf on ${HOSTS.frigg}`),
            fact('config', 'Declared in', t`meerkat ${addr('plugins/audiobookshelf.toml')}`),
          ]),
          rows(
            'store',
            'Protected settings',
            [
              entry('api-key', 'API key', true, '3 days ago'),
              entry('webhook', 'Webhook secret', false, ''),
            ],
            'This plugin keeps no private settings',
          ),
        ],
      });
    },

    'rollout.overview'() {
      const rollback = simple({
        id: 'rollout:thor:rollback',
        label: 'Roll back thor',
        aria: t`Roll back ${HOSTS.thor} to 0.2.8`,
        intent: 'primary',
        title: t`Roll back ${HOSTS.thor} to 0.2.8`,
        summary: txt('Reinstalls 0.2.8 and restarts the daemon'),
        provider: 'orca',
        tool: 'system.update',
        risk: 'medium',
        done: t`${HOSTS.thor} runs 0.2.8`,
      });
      const retry = simple({
        id: 'rollout:thor:retry',
        label: 'Retry thor',
        aria: t`Retry the update on ${HOSTS.thor}`,
        title: t`Retry 0.2.9 on ${HOSTS.thor}`,
        summary: txt('Runs the update again and waits for its health check'),
        provider: 'orca',
        tool: 'system.update',
        risk: 'medium',
        done: t`${HOSTS.thor} is updating`,
      });
      return page({
        title: txt('Rollouts'),
        subtitle: txt('How releases reach the fleet: policy, the current rollout and its history'),
        attention: [
          {
            id: uid('attention:rollout:thor'),
            health: 'critical',
            title: txt('0.2.9 is halted: thor failed its health check'),
            cause: txt('The daemon on thor did not answer within 5 minutes of the update.'),
            actions: [rollback, retry],
            target: { kind: 'rollouts', id: null },
          },
        ],
        blocks: [
          facts(
            'policy',
            'Policy',
            [
              fact('channel', 'Channel', txt('stable')),
              fact('waves', 'Waves', txt('frigg first, then thor and loki, then everything else')),
              fact('soak', 'Soak', txt('30 minutes healthy before the next wave')),
              fact('auto', 'Auto-deploy', txt('on · new stable releases start a rollout')),
              fact('config', 'Declared in', t`meerkat ${addr('fleet/rollout.toml')}`),
            ],
            [
              editAction(actions, {
                id: 'rollout:policy',
                noun: 'rollout',
                name: txt('policy'),
                provider: 'orca',
                tool: 'rollout.policy.upsert',
                fields: [
                  field({
                    id: 'channel',
                    label: 'Channel',
                    kind: 'select',
                    value: 'stable',
                    required: true,
                    options: [option('stable', 'stable'), option('rc', 'rc')],
                  }),
                  field({ id: 'soak', label: 'Soak in minutes', kind: 'number', value: 30 }),
                  field({ id: 'auto', label: 'Auto-deploy', kind: 'toggle', value: true }),
                ],
                save: () => undefined,
                risk: 'medium',
              }),
            ],
          ),
          stages(
            'current',
            'Rollout of 0.2.9',
            [
              stage(
                'w1',
                t`Wave 1 · ${HOSTS.frigg}`,
                status('done', 'success'),
                txt('healthy for 30 minutes'),
              ),
              stage(
                'w2',
                t`Wave 2 · ${HOSTS.thor}, ${HOSTS.loki}`,
                status('halted', 'error'),
                txt('thor failed its health check; loki waits'),
              ),
              stage(
                'w3',
                txt('Wave 3 · 4 more systems'),
                status('next', 'neutral'),
                txt('starts when wave 2 is healthy'),
              ),
            ],
            [rollback],
          ),
          rows(
            'history',
            'History',
            [
              row({
                key: 'r:028',
                name: txt('0.2.8'),
                summary: txt('7 systems · 2 hours end to end'),
                status: status('complete', 'success'),
              }),
              row({
                key: 'r:027',
                name: txt('0.2.7'),
                summary: txt('7 systems · rolled back on loki, then complete'),
                status: status('complete', 'success'),
              }),
            ],
            'No rollouts yet',
          ),
        ],
      });
    },

    'change.overview'() {
      const held = (key: string, title: string, summary: string) =>
        simple({
          id: `change:${key}:approve`,
          label: 'Approve',
          aria: txt(`Approve ${title}`),
          intent: 'primary',
          title: txt(`Approve ${title}`),
          summary: txt(summary),
          provider: 'cloudflare',
          tool: 'plan.approve',
          risk: 'high',
          role: 'super-admin',
          done: txt(`${title} is approved and applying`),
          apply: () => {
            const m = changes.merges.find(x => x.key === key);
            if (m) m.state = 'applied';
          },
        });
      const pull = simple({
        id: 'change:pull',
        label: 'Pull meerkat now',
        title: txt('Pull meerkat'),
        summary: txt('Fetches main, validates every new commit and plans what changed'),
        provider: 'meerkat',
        tool: 'config.source.pull',
        done: txt('meerkat is pulled; 2 new commits'),
        apply: () => {
          if (!changes.merges.some(m => m.key === '45'))
            changes.merges.unshift(
              {
                key: '46',
                title: 'Merge 46: new share for photos',
                state: 'invalid',
                errors: [
                  'storage/shares/photos.toml: path must be absolute, got "photos"',
                  'storage/shares/photos.toml: export.clients names system "odin", which is not in the fleet',
                  'storage/shares/photos.toml: replication.engine "rsync2" is not one of syncthing, zfs_send, rsync, pbs_sync',
                ],
              },
              { key: '45', title: 'Merge 45: jellyfin memory to 4 GB', state: 'ready', errors: [] },
            );
        },
      });
      const applyMerge = (key: string, title: string) =>
        actions.define({
          id: `change:${key}:apply`,
          label: 'Apply',
          ariaLabel: txt(`Apply ${title}`),
          intent: 'primary',
          plan: () => ({
            tool: 'config.source.apply',
            title: txt(`Apply ${title}`),
            summary: txt('1 change on proxmox, from meerkat commit e7a04b2'),
            risk: 'medium',
            role: 'admin',
            origin: txt(`From ${title}, merged by operator`),
            changes: [
              {
                action: 'change',
                provider: 'proxmox',
                group: 'Workload · proxmox',
                target: 'jellyfin/memory',
                subject: t`${workloadRef('jellyfin')}`,
                summary: txt('Memory'),
                before: txt('2,048 MB'),
                after: txt('4,096 MB'),
              },
            ],
          }),
          apply: () => {
            const m = changes.merges.find(x => x.key === key);
            if (m) m.state = 'applied';
            changes.drift = false;
            return t`${workloadRef('jellyfin')} runs with 4,096 MB, as meerkat declares`;
          },
        });
      const stateOf = (m: Merge) =>
        m.state === 'held'
          ? status('held for approval', 'warning')
          : m.state === 'ready'
            ? status('valid · ready to apply', 'info')
            : m.state === 'invalid'
              ? status(`${String(m.errors.length)} errors`, 'error')
              : m.state === 'scheduled'
                ? status('scheduled', 'info')
                : status('applied', 'success');
      const attention: Attention[] = [
        ...(changes.drift
          ? [
              {
                id: uid('attention:change:drift'),
                health: 'warn' as const,
                title: txt('jellyfin memory differs from meerkat'),
                cause: t`Git says 4,096 MB in ${addr('workloads/jellyfin.toml')}; jellyfin runs with 2,048 MB, changed by hand on frigg.`,
                actions: [
                  simple({
                    id: 'change:drift:apply',
                    label: 'Apply git to live',
                    intent: 'primary',
                    title: txt('Apply meerkat to jellyfin'),
                    summary: txt('jellyfin gets 4,096 MB as declared'),
                    provider: 'proxmox',
                    tool: 'workload.update',
                    done: txt('jellyfin matches meerkat'),
                    apply: () => {
                      changes.drift = false;
                    },
                  }),
                  simple({
                    id: 'change:drift:record',
                    label: 'Write live to git',
                    title: txt('Record the live value in meerkat'),
                    summary: txt('meerkat gets a commit with 2,048 MB'),
                    provider: 'meerkat',
                    tool: 'config.source.push',
                    config: 'workloads/jellyfin.toml',
                    done: txt('meerkat records 2,048 MB'),
                    apply: () => {
                      changes.drift = false;
                    },
                  }),
                ],
                target: { kind: 'changes' as const, id: null },
              },
            ]
          : []),
        ...changes.merges
          .filter(m => m.state === 'invalid')
          .map(m => ({
            id: uid(`attention:change:${m.key}`),
            health: 'warn' as const,
            title: txt(`${m.title} does not validate`),
            cause: txt(m.errors.join('; ')),
            actions: [
              simple({
                id: `change:${m.key}:revert`,
                label: 'Revert the merge',
                aria: txt(`Revert ${m.title}`),
                intent: 'primary',
                title: txt(`Revert ${m.title}`),
                summary: txt('meerkat gets a revert commit; nothing changes live'),
                provider: 'meerkat',
                tool: 'config.source.push',
                done: txt(`${m.title} is reverted`),
                apply: () => {
                  changes.merges = changes.merges.filter(x => x.key !== m.key);
                },
              }),
            ],
            target: { kind: 'changes' as const, id: null },
          })),
      ];
      return page({
        title: txt('Config changes'),
        subtitle: t`Declared state lives in meerkat ${addr('git@example.net:home/meerkat')}; the UI and a git merge both go through a plan`,
        attention,
        blocks: [
          facts(
            'repo',
            'meerkat',
            [
              fact('branch', 'Branch', txt('main')),
              fact('head', 'Last commit', txt('c3d58e1 · 12 minutes ago')),
              fact('sync', 'Last sync', txt('1 minute ago')),
            ],
            [pull],
          ),
          rows(
            'merges',
            'Changes from meerkat',
            changes.merges.map(m =>
              row({
                key: `merge:${m.key}`,
                name: txt(m.title),
                summary: txt(
                  m.state === 'invalid'
                    ? m.errors.join(' · ')
                    : m.state === 'held'
                      ? 'Billable · needs super-admin; the merge was approved as admin'
                      : m.state === 'scheduled'
                        ? 'Applies at the next maintenance window, 03:00'
                        : m.state === 'ready'
                          ? 'Validated; 1 change on proxmox'
                          : 'Applied',
                ),
                status: stateOf(m),
                actions:
                  m.state === 'held'
                    ? [held(m.key, m.title, 'Creates a billable Cloudflare container for ronin')]
                    : m.state === 'ready'
                      ? [applyMerge(m.key, m.title)]
                      : [],
              }),
            ),
            'No changes from meerkat',
          ),
        ],
      });
    },
  };
}
