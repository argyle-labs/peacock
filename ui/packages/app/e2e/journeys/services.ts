import type {
  ActionValues,
  AllowedAction,
  Attention,
  FieldProblem,
  FieldRow,
  HealthLevel,
  LogView,
  Ref,
  Text,
  Uuid,
} from '../../src/lib/proposed/plan.ts';
import type { ServiceEvent, ServiceSection } from '../../src/lib/proposed/service.ts';
import { isDrift, isRealized, type NetworkApi } from './network.ts';
import {
  addr,
  createAction,
  declared,
  deleteAction,
  editAction,
  fail,
  field,
  option,
  provider,
  ref,
  status,
  SYSTEMS,
  t,
  text,
  txt,
  uid,
  writes,
  type ActionRegistry,
  type ChangeDraft,
  type DesignHandlers,
  type DraftRegistry,
  type DraftShape,
  type Failure,
  type PlanRegistry,
} from './plans.ts';
import { GUESTS, SHARES, type StorageApi } from './storage.ts';

const MINUTE = 60_000;
const OPERATOR = ref(uid('person:operator'), 'person', 'operator');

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

type Runtime = 'lxc' | 'docker' | 'vm';

type AddressMode = 'dhcp_reservation' | 'static' | 'dhcp';

interface AppOption {
  id: Uuid;
  plugin: Ref;
  label: string;
  summary: Text;
  versions: string[];
  runtimes: Runtime[];
}

interface ServiceMountSpec {
  id: Uuid | null;
  shareId: Uuid;
  path: string;
  readOnly: boolean;
}

interface ServiceSpec {
  id: Uuid | null;
  name: string;
  appId: Uuid;
  placement: {
    targetId: Uuid;
    runtime: Runtime;
    version: string;
    cpu: number;
    memoryMb: number;
    diskGb: number;
    start: boolean;
  };
  network: { mode: AddressMode; address: string; vlanId: Uuid | null };
  routes: { fqdn: string; tailnet: boolean; tailnetName: string; publicFqdn: string | null };
  storage: ServiceMountSpec[];
  app: ActionValues;
  backup: { enabled: boolean; schedule: string; targetId: Uuid | null };
}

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
  commit: string;
  changedAt: number;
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

function problemsOf(spec: ServiceSpec, password: string | null): FieldProblem[] {
  const out: FieldProblem[] = [];
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(spec.name))
    out.push({
      message: 'The name is 2 to 31 lowercase letters, digits or dashes, such as audiobookshelf.',
      field: 'name',
    });
  if (!APPS.some(a => a.id === spec.appId))
    out.push({ message: 'Choose an app from the catalog.', field: 'app' });
  if (![SYSTEMS.frigg.id, SYSTEMS.baldur.id].includes(spec.placement.targetId))
    out.push({ message: 'Choose a system that fits the app.', field: 'placement.targetId' });
  if (spec.placement.cpu < 1 || spec.placement.cpu > 16)
    out.push({ message: 'CPU cores are from 1 to 16.', field: 'placement.cpu' });
  if (spec.placement.memoryMb < 256 || spec.placement.memoryMb > 65_536)
    out.push({ message: 'Memory is from 256 to 65,536 MB.', field: 'placement.memoryMb' });
  if (spec.network.mode !== 'dhcp' && !IPV4.test(spec.network.address))
    out.push({
      message: `${spec.network.address || 'The address'}: an IPv4 address takes four numbers from 0 to 255, such as 192.0.2.50`,
      field: 'network.address',
    });
  if (!FQDN.test(spec.routes.fqdn))
    out.push({
      message: `${spec.routes.fqdn || 'The name'}: a name is fully qualified, such as audiobookshelf.example.net`,
      field: 'routes.fqdn',
    });
  if (spec.routes.tailnet && !/^[a-z0-9-]+$/.test(spec.routes.tailnetName))
    out.push({
      message: 'The tailnet name is lowercase letters, digits or dashes.',
      field: 'routes.tailnetName',
    });
  if (spec.routes.publicFqdn !== null && !FQDN.test(spec.routes.publicFqdn))
    out.push({
      message: 'The public name is fully qualified, such as books.example.org.',
      field: 'routes.publicFqdn',
    });
  for (const [i, m] of spec.storage.entries()) {
    if (!SHARE_LIST.some(x => x.id === m.shareId))
      out.push({ message: `Share ${String(i + 1)}: choose a share.`, field: 'storage' });
    if (!m.path.startsWith('/'))
      out.push({
        message: `Share ${String(i + 1)}: the path inside is absolute, such as /audiobooks.`,
        field: 'storage',
      });
  }
  if (!text(spec.app, 'adminUser'))
    out.push({ message: 'Name the first admin user.', field: 'app.adminUser' });
  if (password !== null && password.length < 8)
    out.push({ message: 'A password has at least 8 characters.', field: 'app.adminPassword' });
  return out;
}

function validate(spec: ServiceSpec, password: string | null): Failure | null {
  const first = problemsOf(spec, password)[0];
  return first ? fail(422, 'invalid', first.message, first.field) : null;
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
        summary: txt('First admin user; its password is stored in the orca secret store'),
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
  drafts: DraftRegistry,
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
      commit: '4f1c2ab',
      changedAt: now() - 3 * 24 * 60 * MINUTE,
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

  function plan(spec: ServiceSpec, password: string | null) {
    const problem = validate(spec, password);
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
        config: writes(`services/${spec.name}.toml`),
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
          current.commit = 'c3d58e1';
          current.changedAt = now();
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
          commit: 'a91e07d',
          changedAt: now(),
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

  const TARGETS = [
    {
      system: SYSTEMS.frigg,
      runtimes: ['lxc', 'vm'] as Runtime[],
      provider: P.proxmox,
      note: txt('Proxmox · 18 GB memory free'),
      fits: true,
    },
    {
      system: SYSTEMS.baldur,
      runtimes: ['docker'] as Runtime[],
      provider: P.docker,
      note: txt('Docker · 6 GB memory free'),
      fits: true,
    },
    {
      system: SYSTEMS.thor,
      runtimes: ['lxc'] as Runtime[],
      provider: P.proxmox,
      note: txt('Proxmox · 91% of disk used; free space first'),
      fits: false,
    },
  ];
  const RUNTIME_LABELS: Record<Runtime, string> = { lxc: 'LXC', docker: 'Docker', vm: 'VM' };
  const MODE_LABELS: Record<AddressMode, string> = {
    dhcp_reservation: 'DHCP reservation',
    static: 'Static address',
    dhcp: 'DHCP, no reservation',
  };

  const valuesOf = (spec: ServiceSpec): ActionValues => ({
    name: spec.name,
    app: spec.appId,
    'placement.targetId': spec.placement.targetId,
    'placement.runtime': spec.placement.runtime,
    'placement.version': spec.placement.version,
    'placement.cpu': spec.placement.cpu,
    'placement.memoryMb': spec.placement.memoryMb,
    'placement.diskGb': spec.placement.diskGb,
    'placement.start': spec.placement.start,
    'network.mode': spec.network.mode,
    'network.address': spec.network.address,
    'network.vlanId': spec.network.vlanId ?? '',
    'routes.fqdn': spec.routes.fqdn,
    'routes.tailnet': spec.routes.tailnet,
    'routes.tailnetName': spec.routes.tailnetName,
    'routes.public': spec.routes.publicFqdn !== null,
    'routes.publicFqdn': spec.routes.publicFqdn ?? '',
    storage: spec.storage.map(m => ({
      shareId: m.shareId,
      path: m.path,
      readOnly: m.readOnly,
    })),
    'app.adminUser': text(spec.app, 'adminUser'),
    'app.adminPassword': '',
    'backup.enabled': spec.backup.enabled,
    'backup.schedule': spec.backup.schedule,
    'backup.targetId': spec.backup.targetId ?? '',
  });

  const rowsOf = (values: ActionValues, id: string): FieldRow[] => {
    const value = values[id];
    return Array.isArray(value) ? value.filter((v): v is FieldRow => typeof v === 'object') : [];
  };
  const numOf = (values: ActionValues, id: string, fallback: number) => {
    const value = values[id];
    return typeof value === 'number' ? value : Number(value ?? fallback);
  };
  const isRuntime = (value: string): value is Runtime =>
    value === 'lxc' || value === 'docker' || value === 'vm';
  const isMode = (value: string): value is AddressMode =>
    value === 'dhcp_reservation' || value === 'static' || value === 'dhcp';

  function specOf(values: ActionValues, current: ServiceState | null): ServiceSpec {
    const app = APPS.find(a => a.id === text(values, 'app')) ?? AUDIOBOOKSHELF;
    const base = current ? structuredClone(current.spec) : defaultSpec(app);
    const runtime = text(values, 'placement.runtime');
    const mode = text(values, 'network.mode');
    const name = current ? current.spec.name : text(values, 'name');
    return {
      ...base,
      name,
      appId: app.id,
      placement: {
        targetId: text(values, 'placement.targetId'),
        runtime: isRuntime(runtime) ? runtime : 'lxc',
        version: text(values, 'placement.version'),
        cpu: numOf(values, 'placement.cpu', 2),
        memoryMb: numOf(values, 'placement.memoryMb', 2048),
        diskGb: numOf(values, 'placement.diskGb', 8),
        start: values['placement.start'] === true,
      },
      network: {
        mode: isMode(mode) ? mode : 'dhcp',
        address: text(values, 'network.address'),
        vlanId: text(values, 'network.vlanId') || null,
      },
      routes: {
        fqdn: text(values, 'routes.fqdn'),
        tailnet: values['routes.tailnet'] === true,
        tailnetName: text(values, 'routes.tailnetName'),
        publicFqdn: values['routes.public'] === true ? text(values, 'routes.publicFqdn') : null,
      },
      storage: rowsOf(values, 'storage').map(row => {
        const shareId = typeof row['shareId'] === 'string' ? row['shareId'] : '';
        return {
          id: base.storage.find(m => m.shareId === shareId)?.id ?? null,
          shareId,
          path: typeof row['path'] === 'string' ? row['path'].trim() : '',
          readOnly: row['readOnly'] === true,
        };
      }),
      app: {
        adminUser: text(values, 'app.adminUser'),
        adminPassword: current ? text(current.spec.app, 'adminPassword') : `secret:${name}.admin`,
      },
      backup: {
        enabled: values['backup.enabled'] === true,
        schedule: text(values, 'backup.schedule'),
        targetId: text(values, 'backup.targetId') || null,
      },
    };
  }

  function render(input: ActionValues, current: ServiceState | null): DraftShape {
    const values = { ...input };
    const app = APPS.find(a => a.id === text(values, 'app')) ?? AUDIOBOOKSHELF;
    if (!current && APPS.some(a => a.label.toLowerCase() === text(values, 'name')))
      values['name'] = app.label.toLowerCase();
    if (!app.versions.includes(text(values, 'placement.version')))
      values['placement.version'] = app.versions[0] ?? '';
    const target =
      TARGETS.find(x => x.system.id === text(values, 'placement.targetId')) ?? TARGETS[0];
    const runtimes = (target?.runtimes ?? []).filter(r => app.runtimes.includes(r) || r === 'vm');
    if (!runtimes.some(r => r === text(values, 'placement.runtime')))
      values['placement.runtime'] = runtimes[0] ?? 'lxc';
    const creating = current === null;
    const mode = text(values, 'network.mode');
    return {
      title: current ? t`Edit ${current.ref}` : txt('New service'),
      sequential: creating,
      values,
      steps: [
        {
          id: 'app',
          label: 'App',
          providers: [],
          fields: [
            field({
              id: 'app',
              label: 'App',
              kind: 'choice',
              value: app.id,
              required: true,
              refresh: true,
              options: APPS.map(a =>
                option(a.id, a.label, { summary: a.summary, available: creating }),
              ),
            }),
            ...(creating
              ? [field({ id: 'name', label: 'Name', kind: 'text', value: '', required: true })]
              : []),
          ],
        },
        {
          id: 'placement',
          label: 'Target',
          providers: target ? [target.provider] : [],
          fields: [
            field({
              id: 'placement.targetId',
              label: 'System',
              kind: 'select',
              value: '',
              required: true,
              refresh: true,
              options: TARGETS.map(x =>
                option(x.system.id, t`${x.system}`, {
                  summary: x.note,
                  available: x.fits,
                }),
              ),
            }),
            field({
              id: 'placement.runtime',
              label: 'Runs as',
              kind: 'select',
              value: '',
              required: true,
              options: runtimes.map(r => option(r, RUNTIME_LABELS[r])),
            }),
            field({
              id: 'placement.version',
              label: 'Version',
              kind: 'select',
              value: '',
              required: true,
              options: app.versions.map(v => option(v, v)),
            }),
            field({ id: 'placement.cpu', label: 'CPU cores', kind: 'number', value: 2 }),
            field({ id: 'placement.memoryMb', label: 'Memory in MB', kind: 'number', value: 2048 }),
            field({ id: 'placement.diskGb', label: 'Disk in GB', kind: 'number', value: 8 }),
            field({
              id: 'placement.start',
              label: 'Start once created',
              kind: 'toggle',
              value: true,
            }),
          ],
        },
        {
          id: 'network',
          label: 'Network',
          providers: [P.opnsense],
          fields: [
            field({
              id: 'network.mode',
              label: 'Address',
              kind: 'select',
              value: '',
              required: true,
              refresh: true,
              options: Object.entries(MODE_LABELS).map(([v, l]) => option(v, l)),
            }),
            ...(mode === 'dhcp'
              ? []
              : [
                  field({
                    id: 'network.address',
                    label: 'IPv4 address',
                    kind: 'text',
                    value: '',
                    masked: true,
                  }),
                ]),
            field({
              id: 'network.vlanId',
              label: 'VLAN',
              kind: 'select',
              value: '',
              required: true,
              options: [LAN, IOT].map(v => option(v.id, v.label)),
            }),
          ],
        },
        {
          id: 'routes',
          label: 'Routes',
          providers: [P.caddy, P.adguard, P.tailscale, P.cloudflare],
          fields: [
            field({ id: 'routes.fqdn', label: 'FQDN', kind: 'text', value: '', masked: true }),
            field({
              id: 'routes.tailnet',
              label: 'On the tailnet',
              kind: 'toggle',
              value: true,
              refresh: true,
            }),
            ...(values['routes.tailnet'] === true
              ? [
                  field({
                    id: 'routes.tailnetName',
                    label: 'Tailnet name',
                    kind: 'text',
                    value: '',
                  }),
                ]
              : []),
            field({
              id: 'routes.public',
              label: 'Public on the internet',
              kind: 'toggle',
              value: false,
              refresh: true,
            }),
            ...(values['routes.public'] === true
              ? [
                  field({
                    id: 'routes.publicFqdn',
                    label: 'Public FQDN',
                    kind: 'text',
                    value: '',
                    masked: true,
                  }),
                ]
              : []),
          ],
        },
        {
          id: 'storage',
          label: 'Storage',
          providers: [P.storage],
          fields: [
            field({
              id: 'storage',
              label: 'Share',
              kind: 'rows',
              value: [],
              columns: [
                field({
                  id: 'shareId',
                  label: 'Share',
                  kind: 'select',
                  value: SHARE_LIST[0]?.id ?? '',
                  required: true,
                  options: SHARE_LIST.map(x =>
                    option(x.id, t`${x}`, {
                      summary: t`on ${SYSTEMS.willow}, replicated to ${SYSTEMS.maple}`,
                    }),
                  ),
                }),
                field({ id: 'path', label: 'Path inside', kind: 'text', value: '', masked: true }),
                field({ id: 'readOnly', label: 'Read-only', kind: 'toggle', value: false }),
              ],
            }),
          ],
        },
        {
          id: 'users',
          label: 'Users',
          providers: [app.plugin],
          fields: [
            field({
              id: 'app.adminUser',
              label: 'First admin user',
              kind: 'text',
              value: 'admin',
              required: true,
            }),
            ...(creating
              ? [
                  field({
                    id: 'app.adminPassword',
                    label: 'Admin password',
                    kind: 'secret',
                    value: '',
                    required: true,
                    help: txt('Stored in the orca secret store; the app reads it from there.'),
                  }),
                ]
              : []),
          ],
        },
        {
          id: 'backup',
          label: 'Backups',
          providers: [P.vzdump],
          fields: [
            field({
              id: 'backup.enabled',
              label: 'Back up',
              kind: 'toggle',
              value: true,
              refresh: true,
            }),
            ...(values['backup.enabled'] === true
              ? [
                  field({
                    id: 'backup.schedule',
                    label: 'Schedule (cron)',
                    kind: 'text',
                    value: '',
                  }),
                  field({
                    id: 'backup.targetId',
                    label: 'To',
                    kind: 'select',
                    value: '',
                    required: true,
                    options: [SYSTEMS.maple, SYSTEMS.willow].map(x => option(x.id, t`${x}`)),
                  }),
                ]
              : []),
          ],
        },
      ],
    };
  }

  const serviceById = (id: Uuid | null) =>
    id === null ? null : (services.find(x => x.ref.id === id) ?? null);

  drafts.register('service', {
    open: subjectId => {
      if (subjectId === null) return valuesOf(defaultSpec(AUDIOBOOKSHELF));
      const s = serviceById(subjectId);
      return s ? valuesOf(s.spec) : fail(404, 'not_found', 'This service is not in this fleet');
    },
    render: (values, subjectId) => render(values, serviceById(subjectId)),
    check: (values, subjectId) => {
      const current = serviceById(subjectId);
      return problemsOf(
        specOf(values, current),
        current === null ? text(values, 'app.adminPassword') : null,
      );
    },
    plan: (values, subjectId) => {
      const current = serviceById(subjectId);
      return plan(
        specOf(values, current),
        current === null ? text(values, 'app.adminPassword') : null,
      );
    },
  });

  function lifecycle(s: ServiceState, kind: 'start' | 'stop' | 'restart'): AllowedAction {
    const label = kind === 'start' ? 'Start' : kind === 'stop' ? 'Stop' : 'Restart';
    const available = kind === 'start' ? !s.running : s.running;
    return actions.define({
      id: `${s.ref.id}:${kind}`,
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
      label,
      ariaLabel: t`${label} ${s.ref}`,
      draft: {
        draft: 'service',
        subject: s.ref.id,
        ...(label === 'Edit'
          ? {}
          : { step: label.replace('Edit ', '').replace('backups', 'backup') }),
      },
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
          kind: 'secret',
          value: '',
          required: true,
          help: txt('Stored in the orca secret store; the app reads it from there.'),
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
        return text(values, 'password').length >= 8
          ? null
          : fail(422, 'invalid', 'A password has at least 8 characters.', 'password');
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
        link: { label: 'Open in Network', target: { kind: 'router', id: null } },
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
                name: txt(r.kindLabel),
                summary: [
                  { addr: r.value },
                  {
                    text: ` · ${
                      r.realizations
                        .filter(isRealized)
                        .map(x => x.provider?.name ?? '')
                        .filter(Boolean)
                        .join(', ') || 'recorded'
                    }`,
                  },
                ],
                status: r.realizations.some(isDrift) ? status('drift', 'warning') : null,
                actions: [],
              })),
              actions: [],
            },
          ],
          actions: [editService(s, 'Edit routes')],
          link: { label: 'Open in Network', target: { kind: 'entity', id: s.ref.id } },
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
                  ? t`${mount.protocol.label} from ${mount.sources.find(x => x.status.label === 'active')?.server ?? SYSTEMS.willow} · ranked ${mount.sources.map(x => x.server.name).join(', ')}`
                  : txt('Not mounted'),
                status: mount && mount.overall !== 'ok' ? status(mount.overall, 'warning') : null,
                actions: [
                  ...(mount
                    ? [
                        actions.define({
                          id: `${m.id ?? share.id}:mount`,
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
                  const problem = validate(next, null);
                  if (problem)
                    return problem.failure.body.field === 'storage'
                      ? fail(422, 'invalid', problem.failure.body.message, 'path')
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
        link: { label: 'Open in Storage', target: { kind: 'mounts', id: host.id } },
      }),
      section('account', 'Users', [app.plugin], {
        collections: [
          {
            id: uid(`collection:${s.ref.id}:users`),
            title: 'Users',
            items: s.users.map(u => ({
              id: u.id,
              name: txt(u.name),
              summary: txt(u.role),
              status: null,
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
        ],
        link: { label: 'Open in Users', target: { kind: 'users', id: null } },
      }),
      section('library', 'Libraries', [app.plugin], {
        collections: [
          {
            id: uid(`collection:${s.ref.id}:libraries`),
            title: 'Libraries',
            items: s.libraries.map(l => ({
              id: l.id,
              name: txt(l.name),
              summary: [{ addr: l.path }],
              status: null,
              actions: [],
            })),
            actions: [],
          },
        ],
        link: { label: 'Open in Libraries', target: { kind: 'libraries', id: null } },
      }),
      section('settings', 'Settings', [app.plugin], {
        facts: [
          {
            id: 'watch',
            label: 'Scanner',
            value: txt(s.watch ? 'Watches the libraries for new files' : 'Scans on a schedule'),
          },
        ],
        actions: [
          editAction(actions, {
            id: `${s.ref.id}:settings`,
            noun: 'settings of',
            name: t`${s.ref}`,
            provider: app.plugin.name,
            tool: `${app.plugin.name}.settings.apply`,
            fields: [
              field({
                id: 'watch',
                label: 'Watch the libraries for new files',
                kind: 'toggle',
                value: s.watch,
              }),
            ],
            save: values => {
              s.watch = values['watch'] === true;
            },
            risk: 'low',
          }),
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

  const healthOf = (s: ServiceState): HealthLevel =>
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
    'service.overview'() {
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
          summary: t`${appOf(s).label} on ${hostOf(s)}`,
          health: healthOf(s),
          headline: txt(s.running ? `${s.spec.routes.fqdn} · running` : 'stopped'),
        })),
        actions: [
          actions.define({
            id: 'services:new',
            label: 'New service',
            link: { kind: 'service_new', id: null },
          }),
        ],
      };
    },
    'service.view'({ serviceId }) {
      const s = services.find(x => x.ref.id === serviceId);
      if (!s) return fail(404, 'not_found', 'This service is not in this fleet');
      return {
        service: s.ref,
        subtitle: t`${appOf(s).label} on ${hostOf(s)}`,
        source: declared(`services/${s.ref.name}.toml`, s.commit, s.changedAt),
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
  };
}
