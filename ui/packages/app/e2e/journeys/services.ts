import type {
  AllowedAction,
  Attention,
  Health,
  LogView,
  Ref,
  Text,
  Uuid,
} from '../../src/lib/proposed/plan.ts';
import type {
  AppOption,
  ServiceDraft,
  ServiceEvent,
  ServiceSection,
  ServiceSpec,
} from '../../src/lib/proposed/service.ts';
import type { NetworkApi } from './network.ts';
import {
  addr,
  createAction,
  deleteAction,
  editAction,
  fail,
  field,
  option,
  provider,
  ref,
  SYSTEMS,
  t,
  text,
  txt,
  uid,
  type ActionRegistry,
  type ChangeDraft,
  type DesignHandlers,
  type Failure,
  type PlanRegistry,
} from './plans.ts';
import { GUESTS, SHARES, type StorageApi } from './storage.ts';

const MINUTE = 60_000;
const OPERATOR = ref('user-1', 'person', 'operator');

const P = {
  proxmox: provider('proxmox'),
  docker: provider('docker'),
  opnsense: provider('opnsense'),
  caddy: provider('caddy'),
  adguard: provider('adguard'),
  tailscale: provider('tailscale'),
  cloudflare: provider('cloudflare'),
  storage: provider('storage'),
  audiobookshelf: provider('audiobookshelf'),
  jellyfin: provider('jellyfin'),
  vzdump: provider('vzdump'),
};

const AUDIOBOOKSHELF: AppOption = {
  id: uid('app:audiobookshelf'),
  plugin: P.audiobookshelf,
  label: 'Audiobookshelf',
  summary: txt('Audiobook and podcast server'),
  versions: ['2.17.5', '2.17.4'],
  runtimes: ['lxc', 'docker'],
};

const JELLYFIN: AppOption = {
  id: uid('app:jellyfin'),
  plugin: P.jellyfin,
  label: 'Jellyfin',
  summary: txt('Media server for films and series'),
  versions: ['10.10.3'],
  runtimes: ['lxc', 'docker'],
};

const APPS: AppOption[] = [AUDIOBOOKSHELF, JELLYFIN];

const FQDN = /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const IPV4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

const LAN = { id: uid('vlan:lan'), label: 'LAN (VLAN 1) · 192.0.2.0/24' };
const IOT = { id: uid('vlan:iot'), label: 'IoT (VLAN 20) · 198.51.100.0/24' };

const SHARE_LIST = [SHARES.audiobooks, SHARES.media, SHARES.books];

interface AppUser {
  id: Uuid;
  name: string;
  role: 'admin' | 'user' | 'guest';
}

interface ServiceState {
  ref: Ref;
  spec: ServiceSpec;
  running: boolean;
  users: AppUser[];
  libraries: { id: Uuid; name: string; path: string }[];
  watch: boolean;
  history: ServiceEvent[];
  lastBackupAt: number | null;
}

const appOf = (s: ServiceState): AppOption =>
  APPS.find(a => a.id === s.spec.appId) ?? AUDIOBOOKSHELF;
const hostOf = (s: ServiceState) =>
  [SYSTEMS.frigg, SYSTEMS.baldur].find(x => x.id === s.spec.placement.targetId) ?? SYSTEMS.frigg;
const shareOf = (id: Uuid) => SHARE_LIST.find(x => x.id === id) ?? SHARES.audiobooks;
const portOf = (s: ServiceState) => (appOf(s).plugin.id === P.jellyfin.id ? 8096 : 13378);

function defaultSpec(app: AppOption): ServiceSpec {
  const key = app.label.toLowerCase();
  return {
    id: null,
    name: key,
    appId: app.id,
    placement: {
      targetId: SYSTEMS.frigg.id,
      runtime: 'lxc',
      version: app.versions[0] ?? '',
      cpu: 2,
      memoryMb: 2048,
      diskGb: 8,
      start: true,
    },
    network: { mode: 'dhcp_reservation', address: '192.0.2.50', vlanId: LAN.id },
    routes: { fqdn: `${key}.example.net`, tailnet: true, tailnetName: key, publicFqdn: null },
    storage: [{ id: null, shareId: SHARES.audiobooks.id, path: '/audiobooks', readOnly: false }],
    app: { adminUser: 'admin', adminPassword: `secret:${key}.admin` },
    backup: { enabled: true, schedule: '0 2 * * *', targetId: SYSTEMS.maple.id },
  };
}

function validate(spec: ServiceSpec): Failure | null {
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(spec.name))
    return fail(
      422,
      'invalid',
      'The name is 2 to 31 lowercase letters, digits or dashes, such as audiobookshelf.',
      'name',
    );
  if (!APPS.some(a => a.id === spec.appId))
    return fail(422, 'invalid', 'Choose an app from the catalog.', 'appId');
  if (![SYSTEMS.frigg.id, SYSTEMS.baldur.id].includes(spec.placement.targetId))
    return fail(422, 'invalid', 'Choose a system that fits the app.', 'placement.targetId');
  if (spec.placement.cpu < 1 || spec.placement.cpu > 16)
    return fail(422, 'invalid', 'CPU cores are from 1 to 16.', 'placement.cpu');
  if (spec.placement.memoryMb < 256 || spec.placement.memoryMb > 65_536)
    return fail(422, 'invalid', 'Memory is from 256 to 65,536 MB.', 'placement.memoryMb');
  if (spec.network.mode !== 'dhcp' && !IPV4.test(spec.network.address))
    return fail(
      422,
      'invalid',
      `${spec.network.address || 'The address'}: an IPv4 address takes four numbers from 0 to 255, such as 192.0.2.50`,
      'network.address',
    );
  if (!FQDN.test(spec.routes.fqdn))
    return fail(
      422,
      'invalid',
      `${spec.routes.fqdn || 'The name'}: a name is fully qualified, such as audiobookshelf.example.net`,
      'routes.fqdn',
    );
  if (spec.routes.tailnet && !/^[a-z0-9-]+$/.test(spec.routes.tailnetName))
    return fail(
      422,
      'invalid',
      'The tailnet name is lowercase letters, digits or dashes.',
      'routes.tailnetName',
    );
  if (spec.routes.publicFqdn !== null && !FQDN.test(spec.routes.publicFqdn))
    return fail(
      422,
      'invalid',
      'The public name is fully qualified, such as books.example.org.',
      'routes.publicFqdn',
    );
  for (const [i, m] of spec.storage.entries()) {
    if (!SHARE_LIST.some(x => x.id === m.shareId))
      return fail(422, 'invalid', 'Choose a share.', `storage.${String(i)}.shareId`);
    if (!m.path.startsWith('/'))
      return fail(
        422,
        'invalid',
        'The path inside is absolute, such as /audiobooks.',
        `storage.${String(i)}.path`,
      );
  }
  if (!text(spec.app, 'adminUser'))
    return fail(422, 'invalid', 'Name the first admin user.', 'app.adminUser');
  if (!text(spec.app, 'adminPassword').startsWith('secret:'))
    return fail(
      422,
      'invalid',
      'The password is a secret reference that starts with secret:',
      'app.adminPassword',
    );
  return null;
}

function compose(spec: ServiceSpec, current: ServiceState | null): ChangeDraft[] {
  const name = spec.name;
  const host =
    [SYSTEMS.frigg, SYSTEMS.baldur].find(x => x.id === spec.placement.targetId) ?? SYSTEMS.frigg;
  const app = APPS.find(a => a.id === spec.appId) ?? AUDIOBOOKSHELF;
  const port = app.plugin.id === P.jellyfin.id ? 8096 : 13378;
  const runtimeProvider = spec.placement.runtime === 'docker' ? 'docker' : 'proxmox';
  const changes: ChangeDraft[] = [];
  const subject = (value: string) => [{ addr: value }];
  const before = current?.spec ?? null;
  if (!before) {
    changes.push(
      {
        action: 'add',
        provider: runtimeProvider,
        group: 'Placement · proxmox',
        target: `${host.id}/${name}`,
        subject: t`${spec.placement.runtime.toUpperCase()} ${name} on ${host}`,
        summary: txt(
          `${app.label} ${spec.placement.version} · ${String(spec.placement.cpu)} cores · ${String(spec.placement.memoryMb)} MB · ${String(spec.placement.diskGb)} GB`,
        ),
        after: txt(spec.placement.start ? 'running' : 'stopped'),
      },
      ...(spec.network.mode === 'dhcp_reservation'
        ? [
            {
              action: 'add' as const,
              provider: 'opnsense',
              group: 'Network · opnsense',
              target: `reservation/${name}`,
              subject: txt(name),
              summary: txt('DHCP reservation for the new MAC'),
              after: subject(spec.network.address),
            },
          ]
        : []),
    );
    for (const m of spec.storage) {
      const s = shareOf(m.shareId);
      changes.push(
        {
          action: 'add',
          provider: 'storage',
          group: 'Storage · nfs',
          target: `${s.id}/export/${host.id}`,
          subject: t`share ${s} on ${SYSTEMS.willow}`,
          summary: t`Export to ${host} over NFS 4.2`,
        },
        {
          action: 'add',
          provider: 'systemd',
          group: 'Storage · nfs',
          target: `${host.id}/mnt/${s.name}`,
          subject: t`${host} ${addr(`/mnt/${s.name}`)}`,
          summary: t`Mount share ${s}, ranked ${SYSTEMS.willow} then ${SYSTEMS.maple}`,
        },
        {
          action: 'add',
          provider: runtimeProvider,
          group: 'Storage · nfs',
          target: `${name}/mp/${s.name}`,
          subject: txt(name),
          summary: t`Bind ${addr(`/mnt/${s.name}`)} → ${addr(m.path)}${m.readOnly ? ' read-only' : ''}`,
        },
      );
    }
    changes.push(
      {
        action: 'add',
        provider: 'adguard',
        group: 'Routes · internal DNS',
        target: `rewrite/${spec.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: t`Rewrite → ${addr(spec.network.address)}`,
      },
      {
        action: 'add',
        provider: 'caddy',
        group: 'Routes · proxy',
        target: `site/${spec.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: t`Site → ${addr(`${spec.network.address}:${String(port)}`)} with a certificate`,
      },
      ...(spec.routes.tailnet
        ? [
            {
              action: 'add' as const,
              provider: 'tailscale',
              group: 'Routes · tailnet',
              target: `node/${spec.routes.tailnetName}`,
              subject: subject(`${spec.routes.tailnetName}.tail0000.ts.net`),
              summary: txt('Joins the tailnet with MagicDNS'),
            },
          ]
        : []),
      ...(spec.routes.publicFqdn
        ? [
            {
              action: 'add' as const,
              provider: 'cloudflare',
              group: 'Routes · public DNS',
              target: `public/${spec.routes.publicFqdn}`,
              subject: subject(spec.routes.publicFqdn),
              summary: txt('Public A record; you asked for it to be public'),
            },
          ]
        : []),
      {
        action: 'add',
        provider: app.plugin.name,
        group: `App · ${app.plugin.name}`,
        target: `${name}/users/${text(spec.app, 'adminUser')}`,
        subject: txt(text(spec.app, 'adminUser')),
        summary: t`First admin user, password from ${addr(text(spec.app, 'adminPassword'))}`,
      },
      ...spec.storage.map(m => ({
        action: 'add' as const,
        provider: app.plugin.name,
        group: `App · ${app.plugin.name}`,
        target: `${name}/libraries/${m.path}`,
        subject: t`library ${addr(m.path)}`,
        summary: txt('Library from the mounted share'),
      })),
      ...(spec.backup.enabled
        ? [
            {
              action: 'add' as const,
              provider: 'vzdump',
              group: 'Backups · vzdump',
              target: `${name}/backup`,
              subject: txt(name),
              summary: t`Back up ${spec.backup.schedule} to ${SYSTEMS.maple}`,
            },
          ]
        : []),
    );
    return changes;
  }
  if (before.routes.fqdn !== spec.routes.fqdn)
    changes.push(
      {
        action: 'change',
        provider: 'adguard',
        group: 'Routes · internal DNS',
        target: `rewrite/${before.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: t`Rewrite → ${addr(spec.network.address)}`,
        before: subject(before.routes.fqdn),
        after: subject(spec.routes.fqdn),
      },
      {
        action: 'change',
        provider: 'caddy',
        group: 'Routes · proxy',
        target: `site/${before.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: txt('Proxy site moves to the new name'),
        before: subject(before.routes.fqdn),
        after: subject(spec.routes.fqdn),
      },
      {
        action: 'add',
        provider: 'caddy',
        group: 'Routes · proxy',
        target: `cert/${spec.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: txt('New certificate; the old one is revoked after the switch'),
      },
    );
  if (before.placement.targetId !== spec.placement.targetId)
    changes.push(
      {
        action: 'change',
        provider: runtimeProvider,
        group: 'Placement · proxmox',
        target: `${name}/host`,
        subject: txt(name),
        summary: t`Moves to ${host}`,
        before: t`${[SYSTEMS.frigg, SYSTEMS.baldur].find(x => x.id === before.placement.targetId) ?? SYSTEMS.frigg}`,
        after: t`${host}`,
      },
      {
        action: 'change',
        provider: 'opnsense',
        group: 'Network · opnsense',
        target: `reservation/${name}`,
        subject: txt(name),
        summary: txt('Reservation follows the new MAC'),
      },
      {
        action: 'change',
        provider: 'systemd',
        group: 'Storage · nfs',
        target: `${name}/mounts`,
        subject: txt(name),
        summary: t`Every mount moves to ${host}`,
      },
    );
  if (before.network.address !== spec.network.address)
    changes.push(
      {
        action: 'change',
        provider: 'opnsense',
        group: 'Network · opnsense',
        target: `reservation/${name}`,
        subject: txt(name),
        summary: txt('DHCP reservation'),
        before: subject(before.network.address),
        after: subject(spec.network.address),
      },
      {
        action: 'change',
        provider: 'adguard',
        group: 'Routes · internal DNS',
        target: `rewrite/${spec.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: txt('Rewrite follows the address'),
        before: subject(before.network.address),
        after: subject(spec.network.address),
      },
      {
        action: 'change',
        provider: 'caddy',
        group: 'Routes · proxy',
        target: `site/${spec.routes.fqdn}`,
        subject: subject(spec.routes.fqdn),
        summary: txt('Upstream follows the address'),
        before: subject(before.network.address),
        after: subject(spec.network.address),
      },
    );
  if (before.routes.publicFqdn !== spec.routes.publicFqdn)
    changes.push(
      spec.routes.publicFqdn
        ? {
            action: 'add',
            provider: 'cloudflare',
            group: 'Routes · public DNS',
            target: `public/${spec.routes.publicFqdn}`,
            subject: subject(spec.routes.publicFqdn),
            summary: txt('Public A record; you asked for it to be public'),
          }
        : {
            action: 'remove',
            provider: 'cloudflare',
            group: 'Routes · public DNS',
            target: `public/${before.routes.publicFqdn ?? ''}`,
            subject: subject(before.routes.publicFqdn ?? ''),
            summary: txt('No longer public'),
          },
    );
  for (const m of spec.storage)
    if (!before.storage.some(x => x.shareId === m.shareId)) {
      const s = shareOf(m.shareId);
      changes.push(
        {
          action: 'add',
          provider: 'storage',
          group: 'Storage · nfs',
          target: `${s.id}/export/${host.id}`,
          subject: t`share ${s} on ${SYSTEMS.willow}`,
          summary: t`Export to ${host} over NFS 4.2`,
        },
        {
          action: 'add',
          provider: 'systemd',
          group: 'Storage · nfs',
          target: `${host.id}/mnt/${s.name}`,
          subject: t`${host} ${addr(`/mnt/${s.name}`)}`,
          summary: t`Mount share ${s}`,
        },
        {
          action: 'add',
          provider: runtimeProvider,
          group: 'Storage · nfs',
          target: `${name}/mp/${s.name}`,
          subject: txt(name),
          summary: t`Bind ${addr(`/mnt/${s.name}`)} → ${addr(m.path)}`,
        },
        {
          action: 'add',
          provider: app.plugin.name,
          group: `App · ${app.plugin.name}`,
          target: `${name}/libraries/${m.path}`,
          subject: t`library ${addr(m.path)}`,
          summary: txt('Library from the mounted share'),
        },
      );
    }
  for (const m of before.storage)
    if (!spec.storage.some(x => x.shareId === m.shareId))
      changes.push({
        action: 'remove',
        provider: runtimeProvider,
        group: 'Storage · nfs',
        target: `${name}/mp/${shareOf(m.shareId).name}`,
        subject: txt(name),
        summary: t`Unbind ${addr(m.path)}; the share data is kept`,
      });
  if (before.placement.version !== spec.placement.version)
    changes.push({
      action: 'change',
      provider: runtimeProvider,
      group: 'Placement · proxmox',
      target: `${name}/version`,
      subject: txt(name),
      summary: txt('App version'),
      before: txt(before.placement.version),
      after: txt(spec.placement.version),
    });
  return changes;
}

export interface ServiceHooks {
  network: NetworkApi;
  storage: StorageApi;
  logs?: (subjectId: Uuid) => LogView | null;
}

export function serviceHandlers(
  actions: ActionRegistry,
  plans: PlanRegistry,
  clock: () => Date,
  hooks: ServiceHooks,
): DesignHandlers {
  const now = () => clock().getTime();
  const jellyfinApp = JELLYFIN;
  const services: ServiceState[] = [
    {
      ref: ref(GUESTS.jellyfin.id, 'service', 'jellyfin'),
      spec: {
        ...defaultSpec(jellyfinApp),
        id: GUESTS.jellyfin.id,
        name: 'jellyfin',
        network: { mode: 'dhcp_reservation', address: '192.0.2.31', vlanId: LAN.id },
        routes: {
          fqdn: 'jellyfin.example.net',
          tailnet: true,
          tailnetName: 'jellyfin',
          publicFqdn: null,
        },
        storage: [
          {
            id: uid('service-mount:jellyfin:media'),
            shareId: SHARES.media.id,
            path: '/media',
            readOnly: false,
          },
        ],
        app: { adminUser: 'admin', adminPassword: 'secret:jellyfin.admin' },
      },
      running: true,
      users: [{ id: uid('app-user:jellyfin:admin'), name: 'admin', role: 'admin' }],
      libraries: [{ id: uid('library:jellyfin:media'), name: 'Media', path: '/media' }],
      watch: true,
      history: [
        {
          id: uid('history:jellyfin:1'),
          at: now() - 3 * 24 * 60 * MINUTE,
          title: txt('Updated to 10.10.3'),
          actor: OPERATOR,
          auditId: uid('audit:3900'),
        },
      ],
      lastBackupAt: now() - 10 * 60 * MINUTE,
    },
  ];

  const record = (s: ServiceState, title: Text) => {
    s.history = [
      {
        id: uid(`history:${s.ref.name}:${String(s.history.length)}:${String(now())}`),
        at: now(),
        title,
        actor: OPERATOR,
        auditId: uid(`audit:${s.ref.name}:${String(now())}`),
      },
      ...s.history,
    ];
  };

  function draftOf(s: ServiceState | null, appId: Uuid | null): ServiceDraft {
    const app = APPS.find(a => a.id === appId) ?? AUDIOBOOKSHELF;
    const spec = s ? structuredClone(s.spec) : defaultSpec(app);
    return {
      title: s ? t`Edit ${s.ref}` : txt('New service'),
      spec,
      apps: APPS,
      targets: [
        {
          system: SYSTEMS.frigg,
          runtimes: ['lxc', 'vm'],
          fits: true,
          note: txt('Proxmox · 18 GB memory free'),
        },
        {
          system: SYSTEMS.baldur,
          runtimes: ['docker'],
          fits: true,
          note: txt('Docker · 6 GB memory free'),
        },
        {
          system: SYSTEMS.thor,
          runtimes: ['lxc'],
          fits: false,
          note: txt('Proxmox · 91% of disk used; free space first'),
        },
      ],
      vlans: [LAN, IOT],
      shares: SHARE_LIST.map(share => ({
        share,
        summary: t`on ${SYSTEMS.willow}, replicated to ${SYSTEMS.maple}`,
      })),
      backupTargets: [SYSTEMS.maple, SYSTEMS.willow],
      appFields: [
        field({
          id: 'adminUser',
          label: 'First admin user',
          kind: 'text',
          value: text(spec.app, 'adminUser'),
          required: true,
        }),
        field({
          id: 'adminPassword',
          label: 'Admin password',
          kind: 'secret_ref',
          value: text(spec.app, 'adminPassword'),
          required: true,
          help: txt('A secret reference, such as secret:audiobookshelf.admin'),
        }),
      ],
      providers: {
        placement: [P.proxmox, P.docker],
        network: [P.opnsense],
        routes: [P.caddy, P.adguard, P.tailscale, P.cloudflare],
        storage: [P.storage],
        app: [app.plugin],
        backup: [P.vzdump],
      },
    };
  }

  function plan(spec: ServiceSpec) {
    const problem = validate(spec);
    if (problem) return problem;
    const current = services.find(s => s.ref.id === spec.id) ?? null;
    if (!current && services.some(s => s.ref.name === spec.name))
      return fail(422, 'invalid', `${spec.name} already exists; choose another name.`, 'name');
    const changes = compose(spec, current);
    if (!changes.length) return fail(422, 'invalid', 'Change at least one setting to preview.');
    const providers = new Set(changes.map(c => c.provider));
    return plans.add(
      {
        tool: 'service.plan',
        title: current ? t`Change ${current.ref}` : t`Create ${spec.name}`,
        summary: t`${changes.length} changes across ${providers.size} providers, applied in this order`,
        risk: 'medium',
        role: 'admin',
        changes,
        refusals: [],
        rollback: txt(
          'Rollback: if any step fails, orca undoes every step already applied, in reverse order.',
        ),
      },
      () => {
        const host =
          [SYSTEMS.frigg, SYSTEMS.baldur].find(x => x.id === spec.placement.targetId) ??
          SYSTEMS.frigg;
        if (current) {
          const before = current.spec;
          for (const m of spec.storage)
            if (!before.storage.some(x => x.shareId === m.shareId)) {
              const s = shareOf(m.shareId);
              hooks.storage.addMount?.(s, host, `/mnt/${s.name}`, current.ref, m.path);
              current.libraries.push({
                id: uid(`library:${current.ref.name}:${m.path}`),
                name: s.name,
                path: m.path,
              });
            }
          if (before.routes.fqdn !== spec.routes.fqdn)
            hooks.network.setFqdn?.(current.ref.id, spec.routes.fqdn);
          current.spec = {
            ...structuredClone(spec),
            storage: spec.storage.map(m => ({
              ...m,
              id: m.id ?? uid(`service-mount:${current.ref.name}:${m.shareId}`),
            })),
          };
          record(current, t`Changed by plan: ${changes.length} changes`);
          return t`${current.ref} is updated on ${providers.size} providers`;
        }
        const id = uid(`service:${spec.name}`);
        const created: ServiceState = {
          ref: ref(id, 'service', spec.name),
          spec: {
            ...structuredClone(spec),
            id,
            storage: spec.storage.map(m => ({
              ...m,
              id: uid(`service-mount:${spec.name}:${m.shareId}`),
            })),
          },
          running: spec.placement.start,
          users: [
            {
              id: uid(`app-user:${spec.name}:${text(spec.app, 'adminUser')}`),
              name: text(spec.app, 'adminUser'),
              role: 'admin',
            },
          ],
          libraries: spec.storage.map(m => ({
            id: uid(`library:${spec.name}:${m.path}`),
            name: shareOf(m.shareId).name,
            path: m.path,
          })),
          watch: true,
          history: [],
          lastBackupAt: null,
        };
        services.push(created);
        hooks.network.addService?.(
          created.ref,
          host,
          spec.network.address,
          spec.routes.fqdn,
          spec.routes.tailnet ? spec.routes.tailnetName : null,
          portOf(created),
        );
        for (const m of spec.storage) {
          const s = shareOf(m.shareId);
          hooks.storage.addMount?.(s, host, `/mnt/${s.name}`, created.ref, m.path);
        }
        record(created, t`Created by plan: ${changes.length} changes`);
        return {
          result: t`${created.ref} is running on ${host}; ${providers.size} providers changed`,
          created: { ref: created.ref, target: { kind: 'service', id } },
        };
      },
    );
  }

  function lifecycle(s: ServiceState, kind: 'start' | 'stop' | 'restart'): AllowedAction {
    const label = kind === 'start' ? 'Start' : kind === 'stop' ? 'Stop' : 'Restart';
    const available = kind === 'start' ? !s.running : s.running;
    return actions.define({
      id: `${s.ref.id}:${kind}`,
      kind,
      label,
      ariaLabel: t`${label} ${s.ref}`,
      intent: kind === 'stop' ? 'destructive' : 'secondary',
      available,
      reason: available ? null : t`${s.ref} is ${s.running ? 'running' : 'stopped'}`,
      plan: () => ({
        tool: `service.${kind}`,
        title: t`${label} ${s.ref} on ${hostOf(s)}`,
        summary:
          kind === 'stop'
            ? t`${s.ref} stops; its routes answer 502 until it starts`
            : t`${s.ref} ${kind === 'start' ? 'starts' : 'restarts'}`,
        risk: kind === 'stop' ? 'medium' : 'low',
        role: 'operator',
        changes: [
          {
            action: 'change',
            provider: s.spec.placement.runtime === 'docker' ? 'docker' : 'proxmox',
            target: `${s.ref.id}/state`,
            subject: t`${s.ref}`,
            summary: txt('Runtime state'),
            before: txt(s.running ? 'running' : 'stopped'),
            after: txt(kind === 'stop' ? 'stopped' : 'running'),
          },
        ],
      }),
      apply: () => {
        s.running = kind !== 'stop';
        record(s, txt(`${label}ed`));
        return t`${s.ref} is ${s.running ? 'running' : 'stopped'}`;
      },
    });
  }

  const editService = (s: ServiceState, label = 'Edit'): AllowedAction =>
    actions.define({
      id: `${s.ref.id}:edit:${label}`,
      kind: 'edit',
      label,
      ariaLabel: t`${label} ${s.ref}`,
      editor: { editor: 'service', subject: s.ref.id },
    });

  function sections(s: ServiceState): ServiceSection[] {
    const app = appOf(s);
    const host = hostOf(s);
    const routes = hooks.network.routesOf?.(s.ref.id) ?? [];
    const remedy = hooks.network.remediation?.(s.ref.id) ?? null;
    const mounts = hooks.storage.mountsOf?.(s.ref.id) ?? [];
    const section = (
      seam: ServiceSection['seam'],
      title: string,
      providers: Ref[],
      partial: Partial<ServiceSection>,
    ): ServiceSection => ({
      id: uid(`section:${s.ref.id}:${seam}`),
      seam,
      title,
      providers,
      health: 'ok',
      facts: [],
      collections: [],
      remediation: null,
      actions: [],
      link: null,
      ...partial,
    });
    const users: AllowedAction = createAction(actions, {
      id: `${s.ref.id}:users`,
      noun: 'user',
      label: 'Add a user',
      provider: app.plugin.name,
      tool: `${app.plugin.name}.user.create`,
      fields: [
        field({ id: 'username', label: 'Username', kind: 'text', value: '', required: true }),
        field({
          id: 'role',
          label: 'Role',
          kind: 'select',
          value: 'user',
          required: true,
          options: [option('admin', 'Admin'), option('user', 'User'), option('guest', 'Guest')],
        }),
        field({
          id: 'password',
          label: 'Password',
          kind: 'secret_ref',
          value: '',
          required: true,
          help: txt('A secret reference, such as secret:abs.maria'),
        }),
      ],
      validate: values => {
        const name = text(values, 'username');
        if (!/^[a-z][a-z0-9._-]{1,31}$/.test(name))
          return fail(
            422,
            'invalid',
            'A username is 2 to 32 lowercase letters, digits, dots or dashes.',
            'username',
          );
        if (s.users.some(u => u.name === name))
          return fail(422, 'invalid', `${name} already exists.`, 'username');
        return text(values, 'password').startsWith('secret:')
          ? null
          : fail(
              422,
              'invalid',
              'The password is a secret reference that starts with secret:',
              'password',
            );
      },
      describe: values => txt(text(values, 'username')),
      create: values => {
        const role = text(values, 'role');
        s.users.push({
          id: uid(`app-user:${s.ref.name}:${text(values, 'username')}`),
          name: text(values, 'username'),
          role: role === 'admin' || role === 'guest' ? role : 'user',
        });
        record(s, t`Added user ${text(values, 'username')}`);
      },
    });
    return [
      section(
        'placement',
        'Placement',
        [s.spec.placement.runtime === 'docker' ? P.docker : P.proxmox],
        {
          health: s.running ? 'ok' : 'warn',
          facts: [
            { id: 'host', label: 'System', value: t`${host}` },
            { id: 'runtime', label: 'Runs as', value: txt(s.spec.placement.runtime.toUpperCase()) },
            {
              id: 'version',
              label: 'Version',
              value: txt(`${app.label} ${s.spec.placement.version}`),
            },
            {
              id: 'resources',
              label: 'Resources',
              value: txt(
                `${String(s.spec.placement.cpu)} cores · ${String(s.spec.placement.memoryMb)} MB · ${String(s.spec.placement.diskGb)} GB`,
              ),
            },
            { id: 'state', label: 'State', value: txt(s.running ? 'running' : 'stopped') },
          ],
          actions: [
            lifecycle(s, 'start'),
            lifecycle(s, 'stop'),
            lifecycle(s, 'restart'),
            editService(s, 'Edit placement'),
          ],
        },
      ),
      section('network', 'Network', [P.opnsense], {
        facts: [
          { id: 'address', label: 'Address', value: [{ addr: s.spec.network.address }] },
          {
            id: 'mode',
            label: 'Assigned by',
            value: txt(
              s.spec.network.mode === 'dhcp_reservation'
                ? 'DHCP reservation on opnsense'
                : s.spec.network.mode === 'static'
                  ? 'Static address'
                  : 'DHCP',
            ),
          },
          {
            id: 'vlan',
            label: 'VLAN',
            value: txt((s.spec.network.vlanId === IOT.id ? IOT : LAN).label),
          },
        ],
        actions: [editService(s, 'Edit network')],
        link: { kind: 'router', id: null },
      }),
      section(
        'routes',
        'Routes',
        [P.caddy, P.adguard, P.tailscale, ...(s.spec.routes.publicFqdn ? [P.cloudflare] : [])],
        {
          health: remedy ? 'warn' : 'ok',
          remediation: remedy,
          collections: [
            {
              id: uid(`collection:${s.ref.id}:routes`),
              title: 'Routes',
              items: routes.map(r => ({
                id: r.id,
                name: txt(r.kindLabel ?? r.kind),
                summary: [
                  { addr: r.value },
                  {
                    text: ` · ${
                      r.realizations
                        .filter(x => x.state === 'realized')
                        .map(x => x.provider?.name ?? '')
                        .filter(Boolean)
                        .join(', ') || 'recorded'
                    }`,
                  },
                ],
                health: r.realizations.some(x => x.state === 'drift') ? 'warn' : null,
                actions: [],
              })),
              actions: [],
            },
          ],
          actions: [editService(s, 'Edit routes')],
          link: { kind: 'entity', id: s.ref.id },
        },
      ),
      section('storage', 'Storage', [P.storage], {
        collections: [
          {
            id: uid(`collection:${s.ref.id}:mounts`),
            title: 'Shares',
            items: s.spec.storage.map(m => {
              const share = shareOf(m.shareId);
              const mount = mounts.find(x => x.share.id === m.shareId);
              return {
                id: m.id ?? uid(`service-mount:${s.ref.name}:${m.shareId}`),
                name: t`share ${share} → ${addr(m.path)}`,
                summary: mount
                  ? t`${mount.protocol.label} from ${mount.sources.find(x => x.state === 'active')?.server ?? SYSTEMS.willow} · ranked ${mount.sources.map(x => x.server.name).join(', ')}`
                  : txt('Not mounted'),
                health: mount && mount.overall !== 'ok' ? mount.overall : null,
                actions: [
                  ...(mount
                    ? [
                        actions.define({
                          id: `${m.id ?? share.id}:mount`,
                          kind: 'open',
                          label: 'Open the mount',
                          ariaLabel: t`Open the mount of ${share}`,
                          link: { kind: 'mount', id: mount.id },
                        }),
                      ]
                    : []),
                ],
              };
            }),
            actions: [
              actions.define({
                id: `${s.ref.id}:add-share`,
                kind: 'create',
                label: 'Add a share',
                ariaLabel: t`Add a share to ${s.ref}`,
                form: {
                  title: t`Add a share to ${s.ref}`,
                  fields: [
                    field({
                      id: 'shareId',
                      label: 'Share',
                      kind: 'select',
                      value: '',
                      required: true,
                      options: SHARE_LIST.filter(
                        x => !s.spec.storage.some(m => m.shareId === x.id),
                      ).map(x => option(x.id, x.name)),
                    }),
                    field({
                      id: 'path',
                      label: 'Path inside',
                      kind: 'text',
                      value: '',
                      required: true,
                      masked: true,
                      help: txt('An absolute path, such as /books'),
                    }),
                  ],
                },
                plan: values => {
                  const shareId = text(values, 'shareId');
                  if (!SHARE_LIST.some(x => x.id === shareId))
                    return fail(422, 'invalid', 'Choose a share.', 'shareId');
                  const next: ServiceSpec = {
                    ...structuredClone(s.spec),
                    storage: [
                      ...s.spec.storage,
                      { id: null, shareId, path: text(values, 'path'), readOnly: false },
                    ],
                  };
                  const problem = validate(next);
                  if (problem)
                    return problem.failure.body.field?.startsWith('storage.')
                      ? fail(422, 'invalid', problem.failure.body.error, 'path')
                      : problem;
                  const changes = compose(next, s);
                  return {
                    tool: 'service.plan',
                    title: t`Add share ${shareOf(shareId)} to ${s.ref}`,
                    summary: t`${changes.length} changes across ${new Set(changes.map(c => c.provider)).size} providers, applied in this order`,
                    risk: 'medium',
                    role: 'admin',
                    changes,
                    rollback: txt(
                      'Rollback: if any step fails, orca undoes every step already applied, in reverse order.',
                    ),
                  };
                },
                apply: values => {
                  const shareRef = shareOf(text(values, 'shareId'));
                  const m = {
                    id: uid(`service-mount:${s.ref.name}:${shareRef.id}`),
                    shareId: shareRef.id,
                    path: text(values, 'path'),
                    readOnly: false,
                  };
                  s.spec.storage.push(m);
                  hooks.storage.addMount?.(shareRef, host, `/mnt/${shareRef.name}`, s.ref, m.path);
                  s.libraries.push({
                    id: uid(`library:${s.ref.name}:${m.path}`),
                    name: shareRef.name,
                    path: m.path,
                  });
                  record(s, t`Added share ${shareRef}`);
                  return t`${shareRef} is mounted in ${s.ref} at ${addr(m.path)}`;
                },
              }),
            ],
          },
        ],
        link: { kind: 'mounts', id: host.id },
      }),
      section('app', app.label, [app.plugin], {
        facts: [
          {
            id: 'watch',
            label: 'Scanner',
            value: txt(s.watch ? 'Watches the libraries for new files' : 'Scans on a schedule'),
          },
        ],
        collections: [
          {
            id: uid(`collection:${s.ref.id}:users`),
            title: 'Users',
            items: s.users.map(u => ({
              id: u.id,
              name: txt(u.name),
              summary: txt(u.role),
              health: null,
              actions: [
                editAction(actions, {
                  id: u.id,
                  noun: 'user',
                  name: txt(u.name),
                  provider: app.plugin.name,
                  tool: `${app.plugin.name}.user.update`,
                  fields: [
                    field({
                      id: 'role',
                      label: 'Role',
                      kind: 'select',
                      value: u.role,
                      required: true,
                      options: [
                        option('admin', 'Admin'),
                        option('user', 'User'),
                        option('guest', 'Guest'),
                      ],
                    }),
                  ],
                  save: values => {
                    const role = text(values, 'role');
                    u.role = role === 'admin' || role === 'guest' ? role : 'user';
                  },
                  risk: 'low',
                }),
                deleteAction(actions, {
                  id: u.id,
                  noun: 'user',
                  name: txt(u.name),
                  provider: app.plugin.name,
                  tool: `${app.plugin.name}.user.delete`,
                  available: !(
                    u.role === 'admin' && s.users.filter(x => x.role === 'admin').length === 1
                  ),
                  reason:
                    u.role === 'admin' && s.users.filter(x => x.role === 'admin').length === 1
                      ? 'It is the only admin'
                      : null,
                  remove: () => {
                    s.users = s.users.filter(x => x.id !== u.id);
                  },
                }),
              ],
            })),
            actions: [users],
          },
          {
            id: uid(`collection:${s.ref.id}:libraries`),
            title: 'Libraries',
            items: s.libraries.map(l => ({
              id: l.id,
              name: txt(l.name),
              summary: [{ addr: l.path }],
              health: null,
              actions: [],
            })),
            actions: [],
          },
        ],
      }),
      section('backup', 'Backups', [P.vzdump], {
        health: s.spec.backup.enabled && s.lastBackupAt === null ? 'unknown' : 'ok',
        facts: [
          {
            id: 'schedule',
            label: 'Schedule',
            value: txt(s.spec.backup.enabled ? s.spec.backup.schedule : 'Off'),
          },
          {
            id: 'target',
            label: 'To',
            value: s.spec.backup.targetId
              ? t`${[SYSTEMS.maple, SYSTEMS.willow].find(x => x.id === s.spec.backup.targetId) ?? SYSTEMS.maple}`
              : txt('Nowhere'),
          },
          {
            id: 'last',
            label: 'Last backup',
            value: txt(
              s.lastBackupAt
                ? '10 hours ago, checksum verified'
                : 'None yet; the first runs tonight',
            ),
          },
        ],
        actions: [
          actions.define({
            id: `${s.ref.id}:backup-now`,
            kind: 'create',
            label: 'Back up now',
            ariaLabel: t`Back up ${s.ref} now`,
            plan: () => ({
              tool: 'backup.run',
              title: t`Back up ${s.ref} now`,
              summary: t`vzdump snapshots ${s.ref} to ${SYSTEMS.maple} and verifies the checksum`,
              risk: 'low',
              role: 'operator',
              changes: [
                {
                  action: 'add',
                  provider: 'vzdump',
                  target: `${s.ref.id}/backup`,
                  subject: t`${s.ref}`,
                  summary: txt('Snapshot backup'),
                },
              ],
            }),
            apply: () => {
              s.lastBackupAt = now();
              return t`${s.ref} is backed up`;
            },
          }),
          editService(s, 'Edit backups'),
        ],
      }),
    ];
  }

  const attentionOf = (s: ServiceState): Attention[] => {
    const remedy = hooks.network.remediation?.(s.ref.id);
    return remedy ? [{ ...remedy, target: { kind: 'service', id: s.ref.id } }] : [];
  };

  const healthOf = (s: ServiceState): Health =>
    attentionOf(s).length ? 'warn' : s.running ? 'ok' : 'warn';

  hooks.network.isService = id => services.some(x => x.ref.id === id);

  hooks.logs = subjectId => {
    const s = services.find(x => x.ref.id === subjectId);
    if (!s) return null;
    const line = (n: number, ago: number, body: Text) => ({
      id: uid(`log:${s.ref.name}:${String(n)}`),
      at: now() - ago * MINUTE,
      level: 'info' as const,
      text: body,
    });
    return {
      subject: s.ref,
      title: t`Logs of ${s.ref}`,
      lines: [
        line(1, 2, txt('Library scan finished: 0 new items')),
        line(2, 60, t`Started on ${hostOf(s)}`),
      ],
    };
  };

  return {
    'service.list'() {
      const attention = services.flatMap(attentionOf);
      return {
        health: attention.length ? 'warn' : 'ok',
        headline: txt(
          attention.length
            ? `${String(attention.length)} needs attention`
            : `${String(services.length)} services · all healthy`,
        ),
        attention,
        services: services.map(s => ({
          service: s.ref,
          appLabel: appOf(s).label,
          host: hostOf(s),
          health: healthOf(s),
          headline: txt(s.running ? `${s.spec.routes.fqdn} · running` : 'stopped'),
        })),
      };
    },
    'service.view'({ serviceId }) {
      const s = services.find(x => x.ref.id === serviceId);
      if (!s) return fail(404, 'not_found', 'This service is not in this fleet');
      const app = appOf(s);
      return {
        service: s.ref,
        app,
        host: hostOf(s),
        health: healthOf(s),
        headline: txt(
          attentionOf(s).length
            ? '1 needs attention'
            : s.running
              ? `Running on ${hostOf(s).name} · every seam is realized`
              : 'Stopped',
        ),
        attention: attentionOf(s),
        sections: sections(s),
        history: s.history,
        actions: [
          actions.define({
            id: `${s.ref.id}:logs`,
            kind: 'open_logs',
            label: 'Logs',
            ariaLabel: t`Logs of ${s.ref}`,
            link: { kind: 'logs', id: s.ref.id },
          }),
          editService(s),
          deleteAction(actions, {
            id: s.ref.id,
            noun: 'service',
            name: t`${s.ref}`,
            provider: 'orca',
            tool: 'service.delete',
            keeps: txt(
              'The container, its reservation, routes and mounts are removed; the shares and backups are kept',
            ),
            remove: () => {
              services.splice(services.indexOf(s), 1);
            },
          }),
        ],
      };
    },
    'service.draft'({ serviceId, appId }) {
      if (serviceId === null) return draftOf(null, appId);
      const s = services.find(x => x.ref.id === serviceId);
      return s ? draftOf(s, null) : fail(404, 'not_found', 'This service is not in this fleet');
    },
    'service.plan'({ spec }) {
      return plan(spec);
    },
  };
}
