import type { TopologyNode } from '../../src/lib/proposed/page.ts';
import type {
  ActionValues,
  AllowedAction,
  Attention,
  FieldProblem,
  Ref,
  Uuid,
} from '../../src/lib/proposed/plan.ts';
import {
  addr,
  declared,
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
  type DesignHandlers,
  type DraftRegistry,
  type DraftShape,
  type PlanRegistry,
} from './plans.ts';
import {
  capabilities,
  capability,
  fact,
  facts,
  page,
  row,
  rows,
  RUNNING,
  STOPPED,
  tile,
} from './views.ts';

const MINUTE = 60_000;

type Runtime = 'vm' | 'lxc' | 'docker' | 'podman' | 'apple' | 'worker';

interface RuntimeInfo {
  label: string;
  provider: Ref;
  snapshots: boolean;
  liveMigrate: boolean;
  move: boolean;
  console: string;
  passthrough: string | null;
  scaleToZero: boolean;
  group: boolean;
}

const P = {
  proxmox: provider('proxmox'),
  docker: provider('docker'),
  podman: provider('podman'),
  apple: provider('apple'),
  cloudflare: provider('cloudflare'),
};

const RUNTIMES: Record<Runtime, RuntimeInfo> = {
  vm: {
    label: 'VM',
    provider: P.proxmox,
    snapshots: true,
    liveMigrate: true,
    move: true,
    console: 'VNC and serial',
    passthrough: 'PCI and USB devices',
    scaleToZero: false,
    group: false,
  },
  lxc: {
    label: 'LXC',
    provider: P.proxmox,
    snapshots: true,
    liveMigrate: false,
    move: true,
    console: 'TTY',
    passthrough: 'Device nodes',
    scaleToZero: false,
    group: false,
  },
  docker: {
    label: 'Docker container',
    provider: P.docker,
    snapshots: false,
    liveMigrate: false,
    move: true,
    console: 'TTY',
    passthrough: '--device',
    scaleToZero: false,
    group: true,
  },
  podman: {
    label: 'Podman container',
    provider: P.podman,
    snapshots: false,
    liveMigrate: false,
    move: true,
    console: 'TTY',
    passthrough: '--device',
    scaleToZero: false,
    group: true,
  },
  apple: {
    label: 'Apple container',
    provider: P.apple,
    snapshots: false,
    liveMigrate: false,
    move: true,
    console: 'TTY',
    passthrough: null,
    scaleToZero: false,
    group: false,
  },
  worker: {
    label: 'Cloudflare Worker',
    provider: P.cloudflare,
    snapshots: false,
    liveMigrate: false,
    move: false,
    console: 'Logs only',
    passthrough: null,
    scaleToZero: true,
    group: true,
  },
};

const HOSTS = {
  ...SYSTEMS,
  bragi: ref('0193a6f0-0000-7000-8000-000000000008', 'system', 'bragi'),
  mint: ref('0193a6f0-0000-7000-8000-000000000009', 'system', 'mint'),
  hemlock: ref('0193a6f0-0000-7000-8000-00000000000a', 'system', 'hemlock'),
  ronin: ref(uid('cloud:cloudflare:ronin'), 'cloud', 'ronin'),
};

interface WorkloadState {
  ref: Ref;
  runtime: Runtime;
  target: Ref;
  targetLabel: string;
  running: boolean;
  cpu: number;
  memoryMb: number;
  image: string;
  address: string | null;
  group: string | null;
  snapshots: string[];
  healthCheck: boolean;
  update: string | null;
  changedAt: number;
}

const workload = (
  name: string,
  runtime: Runtime,
  target: Ref,
  targetLabel: string,
  extra: Partial<WorkloadState>,
): WorkloadState => ({
  ref: ref(uid(`workload:${name}`), 'workload', name),
  runtime,
  target,
  targetLabel,
  running: true,
  cpu: 2,
  memoryMb: 2048,
  image: `ghcr.io/example/${name}:latest`,
  address: null,
  group: null,
  snapshots: [],
  healthCheck: true,
  update: null,
  changedAt: 0,
  ...extra,
});

const HEALTHY = (w: WorkloadState) => !w.healthCheck || w.update !== null;

export interface WorkloadApi {
  topologyChildren?: (systemId: Uuid) => TopologyNode[];
}

export function workloadHandlers(
  actions: ActionRegistry,
  plans: PlanRegistry,
  drafts: DraftRegistry,
  clock: () => Date,
): DesignHandlers {
  const now = () => clock().getTime();
  const list: WorkloadState[] = [
    workload('audiobookshelf', 'lxc', HOSTS.frigg, 'frigg · Proxmox', {
      address: '192.0.2.50',
      snapshots: ['before-2.17.5'],
      image: 'ghcr.io/advplyr/audiobookshelf:2.17.5 (as LXC)',
    }),
    workload('jellyfin', 'lxc', HOSTS.frigg, 'frigg · Proxmox', {
      cpu: 4,
      memoryMb: 4096,
      address: '192.0.2.31',
      image: 'jellyfin/jellyfin:10.10.3 (as LXC)',
    }),
    workload('baldur', 'vm', HOSTS.frigg, 'frigg · Proxmox', {
      cpu: 4,
      memoryMb: 8192,
      address: '192.0.2.40',
      image: 'debian-12 cloud image',
      snapshots: ['weekly'],
    }),
    workload('opnsense', 'vm', HOSTS.loki, 'loki · Proxmox', {
      address: '192.0.2.1',
      image: 'OPNsense 25.1',
    }),
    workload('sonarr', 'docker', HOSTS.baldur, 'baldur · Docker', {
      group: 'arr',
      address: '192.0.2.40:8989',
      healthCheck: false,
      image: 'lscr.io/linuxserver/sonarr:4.0.11',
    }),
    workload('radarr', 'docker', HOSTS.baldur, 'baldur · Docker', {
      group: 'arr',
      address: '192.0.2.40:7878',
      image: 'lscr.io/linuxserver/radarr:5.16.3',
    }),
    workload('whisper', 'podman', HOSTS.bragi, 'bragi · Podman', {
      memoryMb: 6144,
      image: 'ghcr.io/example/whisper:1.2 (rootless)',
    }),
    workload('open-webui', 'apple', HOSTS.mint, 'mint · Apple containers', {
      running: false,
      image: 'ghcr.io/open-webui/open-webui:0.5',
    }),
    workload('ronin-web', 'worker', HOSTS.ronin, 'Cloudflare · ronin', {
      cpu: 0,
      memoryMb: 128,
      image: 'ronin-web bundle 1.4.1',
      update: '1.4.2',
      group: 'ronin',
    }),
  ].map((w, i) => ({ ...w, changedAt: now() - (i + 2) * 24 * 60 * MINUTE }));

  const byId = (id: Uuid) => list.find(w => w.ref.id === id) ?? null;
  const source = (w: WorkloadState) =>
    declared(`workloads/${w.ref.name}.toml`, `7c${String(list.indexOf(w))}e19`, w.changedAt);
  const info = (w: WorkloadState) => RUNTIMES[w.runtime];
  const resources = (w: WorkloadState) =>
    w.runtime === 'worker'
      ? txt(`${String(w.memoryMb)} MB · scales to zero`)
      : txt(`${String(w.cpu)} cores · ${String(w.memoryMb / 1024)} GB`);

  function power(w: WorkloadState, op: 'start' | 'stop' | 'restart'): AllowedAction {
    const label = op === 'start' ? 'Start' : op === 'stop' ? 'Stop' : 'Restart';
    const available = op === 'start' ? !w.running : w.running;
    return actions.define({
      id: `${w.ref.id}:${op}`,
      label,
      ariaLabel: t`${label} ${w.ref}`,
      intent: op === 'stop' ? 'destructive' : 'secondary',
      available,
      reason: available ? null : t`${w.ref} is ${w.running ? 'running' : 'stopped'}`,
      plan: () => ({
        tool: 'workload.power',
        title: t`${label} ${w.ref} on ${w.target}`,
        summary: t`${info(w).provider.name} ${op === 'stop' ? 'stops' : op === 'start' ? 'starts' : 'restarts'} the ${info(w).label}`,
        risk: op === 'stop' ? 'medium' : 'low',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: info(w).provider.name,
            group: `Workload · ${info(w).provider.name}`,
            target: `${w.ref.id}/power`,
            subject: t`${w.ref}`,
            summary: txt('Power state'),
            before: txt(w.running ? 'running' : 'stopped'),
            after: txt(op === 'stop' ? 'stopped' : 'running'),
          },
        ],
      }),
      apply: () => {
        w.running = op !== 'stop';
        return t`${w.ref} is ${w.running ? 'running' : 'stopped'}`;
      },
    });
  }

  function snapshot(w: WorkloadState): AllowedAction {
    return actions.define({
      id: `${w.ref.id}:snapshot`,
      label: 'Snapshot',
      ariaLabel: t`Snapshot ${w.ref}`,
      form: {
        title: t`Snapshot ${w.ref}`,
        fields: [
          field({ id: 'name', label: 'Snapshot name', kind: 'text', value: '', required: true }),
        ],
      },
      plan: values => {
        const name = text(values, 'name');
        if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(name))
          return fail(
            422,
            'invalid',
            'A snapshot name is lowercase letters, digits and dashes.',
            'name',
          );
        return {
          tool: 'workload.snapshot',
          title: t`Snapshot ${w.ref} as ${name}`,
          summary: t`${info(w).provider.name} snapshots the ${info(w).label} on ${w.target}`,
          risk: 'low',
          role: 'admin',
          changes: [
            {
              action: 'add',
              provider: info(w).provider.name,
              group: `Workload · ${info(w).provider.name}`,
              target: `${w.ref.id}/snapshot/${name}`,
              subject: txt(name),
              summary: txt('Snapshot of disk and config'),
            },
          ],
        };
      },
      apply: values => {
        w.snapshots.push(text(values, 'name'));
        return t`${w.ref} has snapshot ${text(values, 'name')}`;
      },
    });
  }

  function resize(w: WorkloadState): AllowedAction {
    return actions.define({
      id: `${w.ref.id}:resources`,
      label: 'Edit resources',
      ariaLabel: t`Edit resources of ${w.ref}`,
      form: {
        title: t`Edit resources of ${w.ref}`,
        fields:
          w.runtime === 'worker'
            ? [field({ id: 'memoryMb', label: 'Memory in MB', kind: 'number', value: w.memoryMb })]
            : [
                field({ id: 'cpu', label: 'CPU cores', kind: 'number', value: w.cpu }),
                field({ id: 'memoryMb', label: 'Memory in MB', kind: 'number', value: w.memoryMb }),
              ],
      },
      plan: values => {
        const memoryMb = Number(values['memoryMb'] ?? w.memoryMb);
        const cpu = Number(values['cpu'] ?? w.cpu);
        if (memoryMb < 128 || memoryMb > 65_536)
          return fail(422, 'invalid', 'Memory is from 128 to 65,536 MB.', 'memoryMb');
        if (w.runtime !== 'worker' && (cpu < 1 || cpu > 32))
          return fail(422, 'invalid', 'CPU cores are from 1 to 32.', 'cpu');
        return {
          tool: 'workload.update',
          title: t`Resize ${w.ref}`,
          summary: t`${info(w).provider.name} applies the new limits${w.runtime === 'lxc' || w.runtime === 'vm' ? ' live' : ' and restarts the container'}`,
          risk: 'medium',
          role: 'admin',
          changes: [
            {
              action: 'change',
              provider: info(w).provider.name,
              group: `Workload · ${info(w).provider.name}`,
              target: `${w.ref.id}/resources`,
              subject: t`${w.ref}`,
              summary: txt('Resources'),
              before: resources(w),
              after:
                w.runtime === 'worker'
                  ? txt(`${String(memoryMb)} MB`)
                  : txt(`${String(cpu)} cores · ${String(memoryMb / 1024)} GB`),
            },
          ],
          config: writes(`workloads/${w.ref.name}.toml`),
        };
      },
      apply: values => {
        w.memoryMb = Number(values['memoryMb'] ?? w.memoryMb);
        w.cpu = Number(values['cpu'] ?? w.cpu);
        w.changedAt = now();
        return t`${w.ref} has its new resources`;
      },
    });
  }

  function migrate(w: WorkloadState): AllowedAction {
    const others = [HOSTS.frigg, HOSTS.thor, HOSTS.loki].filter(h => h.id !== w.target.id);
    return actions.define({
      id: `${w.ref.id}:migrate`,
      label: 'Move',
      ariaLabel: t`Move ${w.ref}`,
      form: {
        title: t`Move ${w.ref}`,
        fields: [
          field({
            id: 'to',
            label: 'To',
            kind: 'select',
            value: '',
            required: true,
            options: others.map(h => option(h.id, t`${h}`)),
          }),
        ],
      },
      plan: values => {
        const to = others.find(h => h.id === text(values, 'to'));
        if (!to) return fail(422, 'invalid', 'Choose where it moves.', 'to');
        return {
          tool: 'workload.migrate',
          title: t`Move ${w.ref} to ${to}`,
          summary: info(w).liveMigrate
            ? t`Live migration; ${w.ref} keeps running`
            : t`${w.ref} stops, its volumes move, then it starts on ${to}`,
          risk: 'medium',
          role: 'admin',
          changes: [
            {
              action: 'change',
              provider: info(w).provider.name,
              group: `Workload · ${info(w).provider.name}`,
              target: `${w.ref.id}/host`,
              subject: t`${w.ref}`,
              summary: txt('Placement'),
              before: t`${w.target}`,
              after: t`${to}`,
            },
          ],
          rollback: t`Rollback: ${w.ref} returns to ${w.target}.`,
          config: writes(`workloads/${w.ref.name}.toml`),
        };
      },
      apply: values => {
        const to = others.find(h => h.id === text(values, 'to'));
        if (to) {
          w.target = to;
          w.targetLabel = `${to.name} · Proxmox`;
        }
        return t`${w.ref} runs on ${w.target}`;
      },
    });
  }

  function addHealthCheck(w: WorkloadState): AllowedAction {
    return actions.define({
      id: `${w.ref.id}:healthcheck`,
      label: 'Add a health check',
      ariaLabel: t`Add a health check to ${w.ref}`,
      intent: 'primary',
      form: {
        title: t`Add a health check to ${w.ref}`,
        fields: [
          field({ id: 'path', label: 'HTTP path', kind: 'text', value: '/ping', required: true }),
        ],
      },
      plan: values => ({
        tool: 'workload.update',
        title: t`Health check for ${w.ref}`,
        summary: t`docker probes ${addr(text(values, 'path'))} every 30 seconds`,
        risk: 'low',
        role: 'admin',
        changes: [
          {
            action: 'add',
            provider: info(w).provider.name,
            group: `Workload · ${info(w).provider.name}`,
            target: `${w.ref.id}/health`,
            subject: t`${w.ref}`,
            summary: t`GET ${addr(text(values, 'path'))} answers 200`,
          },
        ],
        config: writes(`workloads/${w.ref.name}.toml`),
      }),
      apply: () => {
        w.healthCheck = true;
        return t`${w.ref} has a health check`;
      },
    });
  }

  function update(w: WorkloadState): AllowedAction {
    return actions.define({
      id: `${w.ref.id}:update`,
      label: `Update to ${w.update ?? ''}`,
      ariaLabel: t`Update ${w.ref} to ${w.update ?? ''}`,
      intent: 'primary',
      plan: () => ({
        tool: 'workload.update',
        title: t`Update ${w.ref} to ${w.update ?? ''}`,
        summary: t`cloudflare deploys the new bundle; the old version stays for instant rollback`,
        risk: 'medium',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: 'cloudflare',
            group: 'Workload · cloudflare',
            target: `${w.ref.id}/bundle`,
            subject: t`${w.ref}`,
            summary: txt('Bundle'),
            before: txt(w.image),
            after: txt(`ronin-web bundle ${w.update ?? ''}`),
          },
        ],
        rollback: txt('Rollback: the previous deployment is promoted back.'),
        config: writes(`workloads/${w.ref.name}.toml`),
      }),
      apply: () => {
        w.image = `ronin-web bundle ${w.update ?? ''}`;
        w.update = null;
        return t`${w.ref} runs the new bundle`;
      },
    });
  }

  const attentionOf = (w: WorkloadState): Attention[] => [
    ...(w.healthCheck
      ? []
      : [
          {
            id: uid(`attention:${w.ref.id}:health`),
            health: 'warn' as const,
            title: t`${w.ref} has no health check`,
            cause: txt('orca can only tell it is running, not that it answers.'),
            actions: [addHealthCheck(w)],
            target: { kind: 'workload' as const, id: w.ref.id },
          },
        ]),
    ...(w.update
      ? [
          {
            id: uid(`attention:${w.ref.id}:update`),
            health: 'warn' as const,
            title: t`${w.ref} has an update: ${w.update}`,
            cause: txt('A newer bundle is published for this workload.'),
            actions: [update(w)],
            target: { kind: 'workload' as const, id: w.ref.id },
          },
        ]
      : []),
  ];

  const statusOf = (w: WorkloadState) => (w.running ? RUNNING : STOPPED);

  const actionsOf = (w: WorkloadState): AllowedAction[] =>
    w.runtime === 'worker'
      ? [resize(w)]
      : [power(w, 'start'), power(w, 'stop'), power(w, 'restart')];

  function caps(w: WorkloadState) {
    const r = info(w);
    return [
      capability(
        'snapshots',
        'Snapshots',
        r.snapshots,
        txt(
          r.snapshots
            ? 'Disk and config, with rollback'
            : 'State lives in volumes; back them up instead',
        ),
      ),
      capability(
        'live-migrate',
        'Live migration',
        r.liveMigrate,
        txt(
          r.liveMigrate
            ? 'Moves between cluster nodes while running'
            : 'Moves with a stop, volume copy and start',
        ),
      ),
      capability(
        'move',
        'Move to another target',
        r.move,
        txt(r.move ? 'orca moves it and its volumes' : 'Regions are chosen by the edge network'),
      ),
      capability('console', 'Console', true, txt(r.console)),
      capability(
        'passthrough',
        'Device passthrough',
        r.passthrough !== null,
        txt(r.passthrough ?? 'Devices stay with the host'),
      ),
      capability(
        'scale-to-zero',
        'Scales to zero',
        r.scaleToZero,
        txt(r.scaleToZero ? 'Billed per request' : 'Always on'),
      ),
      capability(
        'group',
        'Groups of workloads',
        r.group,
        txt(r.group ? 'Runs as part of a group (compose, bindings)' : 'One workload per guest'),
      ),
    ];
  }

  const workloadRow = (w: WorkloadState) =>
    row({
      key: w.ref.id,
      name: t`${w.ref}`,
      summary: t`${info(w).label} · ${resources(w)}${w.group ? ` · group ${w.group}` : ''}`,
      status: statusOf(w),
      badges: [status(info(w).provider.name, 'info')],
      link: { kind: 'workload', id: w.ref.id },
      source: source(w),
      actions: actionsOf(w),
    });

  drafts.register('deploy', {
    open: () => ({
      app: '',
      target: '',
      provider: '',
      name: '',
      cpu: 2,
      memoryMb: 2048,
      start: true,
    }),
    render: input => render(input),
    check: values => {
      const out: FieldProblem[] = [];
      if (!text(values, 'app')) out.push({ field: 'app', message: 'Choose an app.' });
      if (!text(values, 'target')) out.push({ field: 'target', message: 'Choose a target.' });
      if (!text(values, 'provider')) out.push({ field: 'provider', message: 'Choose a provider.' });
      return out;
    },
    plan: values => deployPlan(values),
  });

  const APPS = [
    {
      id: uid('artifact:audiobookshelf'),
      label: 'Audiobookshelf',
      kind: 'OCI image',
      image: 'ghcr.io/advplyr/audiobookshelf:2.17.5',
      arch: 'amd64, arm64',
    },
    {
      id: uid('artifact:sonarr'),
      label: 'Sonarr',
      kind: 'OCI image',
      image: 'lscr.io/linuxserver/sonarr:4.0.11',
      arch: 'amd64, arm64',
    },
    {
      id: uid('artifact:home-assistant'),
      label: 'Home Assistant OS',
      kind: 'VM image',
      image: 'haos_ova-14.1.qcow2',
      arch: 'amd64',
    },
    {
      id: uid('artifact:ronin-web'),
      label: 'ronin web',
      kind: 'Function bundle',
      image: 'ronin-web bundle 1.4.2',
      arch: 'edge',
    },
  ];

  const TARGETS = [
    {
      id: HOSTS.frigg.id,
      ref: HOSTS.frigg,
      label: t`${HOSTS.frigg}`,
      summary: txt('Proxmox node · 18 GB memory free'),
      accepts: ['OCI image', 'VM image'],
    },
    {
      id: uid('target:yggdrasil'),
      ref: ref(uid('cluster:yggdrasil'), 'cluster', 'yggdrasil'),
      label: t`${ref(uid('cluster:yggdrasil'), 'cluster', 'yggdrasil')}`,
      summary: txt('Proxmox cluster of 3 nodes · placed on the node with room'),
      accepts: ['OCI image', 'VM image'],
    },
    {
      id: HOSTS.baldur.id,
      ref: HOSTS.baldur,
      label: t`${HOSTS.baldur}`,
      summary: txt('Docker host · 6 GB memory free'),
      accepts: ['OCI image'],
    },
    {
      id: HOSTS.bragi.id,
      ref: HOSTS.bragi,
      label: t`${HOSTS.bragi}`,
      summary: txt('Podman host, rootless'),
      accepts: ['OCI image'],
    },
    {
      id: HOSTS.mint.id,
      ref: HOSTS.mint,
      label: t`${HOSTS.mint}`,
      summary: txt('macOS · Apple containers, arm64'),
      accepts: ['OCI image'],
    },
    {
      id: HOSTS.ronin.id,
      ref: HOSTS.ronin,
      label: t`Cloudflare account ${HOSTS.ronin}`,
      summary: txt('Workers, Containers and Pages · billed per use'),
      accepts: ['OCI image', 'Function bundle'],
    },
  ];

  const PROVIDERS: Record<string, { provider: Ref; label: string; detail: string }[]> = {
    [HOSTS.frigg.id]: [
      {
        provider: P.proxmox,
        label: 'Proxmox LXC',
        detail: 'Converts the OCI image to an LXC rootfs',
      },
      { provider: P.proxmox, label: 'Proxmox VM', detail: 'Boots the VM image' },
    ],
    [uid('target:yggdrasil')]: [
      {
        provider: P.proxmox,
        label: 'Proxmox LXC',
        detail: 'Converts the OCI image to an LXC rootfs',
      },
      { provider: P.proxmox, label: 'Proxmox VM', detail: 'Boots the VM image, with HA' },
    ],
    [HOSTS.baldur.id]: [{ provider: P.docker, label: 'Docker', detail: 'Runs the OCI image' }],
    [HOSTS.bragi.id]: [
      { provider: P.podman, label: 'Podman', detail: 'Runs the OCI image rootless with a quadlet' },
    ],
    [HOSTS.mint.id]: [
      {
        provider: P.apple,
        label: 'Apple containers',
        detail: 'Runs the arm64 image in a lightweight VM',
      },
    ],
    [HOSTS.ronin.id]: [
      {
        provider: P.cloudflare,
        label: 'Cloudflare Containers',
        detail: 'Runs the OCI image at the edge',
      },
      {
        provider: P.cloudflare,
        label: 'Cloudflare Workers',
        detail: 'Runs the function bundle at the edge',
      },
    ],
  };

  const accepts = (providerLabel: string, kind: string) =>
    kind === 'VM image'
      ? providerLabel === 'Proxmox VM'
      : kind === 'Function bundle'
        ? providerLabel === 'Cloudflare Workers'
        : providerLabel !== 'Proxmox VM' && providerLabel !== 'Cloudflare Workers';

  function render(input: ActionValues): DraftShape {
    const values = { ...input };
    const app = APPS.find(a => a.id === text(values, 'app')) ?? null;
    const target = TARGETS.find(x => x.id === text(values, 'target')) ?? null;
    const offered =
      target && app ? (PROVIDERS[target.id] ?? []).filter(p => accepts(p.label, app.kind)) : [];
    if (!offered.some(p => p.label === text(values, 'provider')))
      values['provider'] = offered[0]?.label ?? '';
    if (app && !text(values, 'name')) values['name'] = app.label.toLowerCase().replace(/\s+/g, '-');
    const chosen = offered.find(p => p.label === values['provider']) ?? null;
    const edge = chosen?.provider.id === P.cloudflare.id;
    return {
      title: txt('Deploy'),
      sequential: true,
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
              value: '',
              required: true,
              refresh: true,
              options: APPS.map(a => option(a.id, a.label, { summary: `${a.kind} · ${a.image}` })),
            }),
          ],
        },
        {
          id: 'target',
          label: 'Target',
          providers: [],
          fields: [
            field({
              id: 'target',
              label: 'Target',
              kind: 'choice',
              value: '',
              required: true,
              refresh: true,
              options: TARGETS.map(x => {
                const ok = app === null || x.accepts.includes(app.kind);
                return option(x.id, x.label, {
                  summary: x.summary,
                  available: ok,
                  reason: ok
                    ? null
                    : `Takes ${x.accepts.join(' or ')}; ${app.label} is a ${app.kind}`,
                });
              }),
            }),
          ],
        },
        {
          id: 'provider',
          label: 'Provider',
          providers: chosen ? [chosen.provider] : [],
          fields: [
            field({
              id: 'provider',
              label: 'Runs with',
              kind: 'choice',
              value: '',
              required: true,
              refresh: true,
              options: offered.map(p => option(p.label, p.label, { summary: p.detail })),
              help: offered.length
                ? txt('Providers that accept this artifact on this target')
                : txt('Choose an app and a target first'),
            }),
          ],
        },
        {
          id: 'settings',
          label: 'Settings',
          providers: chosen ? [chosen.provider] : [],
          fields: [
            field({ id: 'name', label: 'Name', kind: 'text', value: '', required: true }),
            ...(edge
              ? [field({ id: 'memoryMb', label: 'Memory in MB', kind: 'number', value: 128 })]
              : [
                  field({ id: 'cpu', label: 'CPU cores', kind: 'number', value: 2 }),
                  field({ id: 'memoryMb', label: 'Memory in MB', kind: 'number', value: 2048 }),
                ]),
            field({ id: 'start', label: 'Start once deployed', kind: 'toggle', value: true }),
          ],
        },
      ],
    };
  }

  function deployPlan(values: ActionValues) {
    const app = APPS.find(a => a.id === text(values, 'app'));
    if (!app) return fail(422, 'invalid', 'Choose an app.', 'app');
    const target = TARGETS.find(x => x.id === text(values, 'target'));
    if (!target) return fail(422, 'invalid', 'Choose a target.', 'target');
    if (!target.accepts.includes(app.kind))
      return fail(
        422,
        'invalid',
        `${target.ref.name} takes ${target.accepts.join(' or ')}.`,
        'target',
      );
    const chosen = (PROVIDERS[target.id] ?? []).find(
      p => p.label === text(values, 'provider') && accepts(p.label, app.kind),
    );
    if (!chosen) return fail(422, 'invalid', 'Choose a provider.', 'provider');
    const name = text(values, 'name');
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(name))
      return fail(
        422,
        'invalid',
        'The name is 2 to 31 lowercase letters, digits or dashes.',
        'name',
      );
    if (list.some(w => w.ref.name === name))
      return fail(422, 'invalid', `${name} already exists.`, 'name');
    const billable = chosen.provider.id === P.cloudflare.id;
    const runtime: Runtime =
      chosen.label === 'Proxmox VM'
        ? 'vm'
        : chosen.label === 'Proxmox LXC'
          ? 'lxc'
          : chosen.label === 'Docker'
            ? 'docker'
            : chosen.label === 'Podman'
              ? 'podman'
              : chosen.label === 'Apple containers'
                ? 'apple'
                : 'worker';
    return plans.add(
      {
        tool: 'deploy.plan',
        title: t`Deploy ${name} to ${target.ref}`,
        summary: t`${app.kind} ${app.image} with ${chosen.label}`,
        risk: billable ? 'high' : 'medium',
        role: billable ? 'super-admin' : 'admin',
        changes: [
          {
            action: 'add',
            provider: 'orca',
            group: 'Artifact',
            target: `artifact/${app.id}`,
            subject: txt(app.image),
            summary: txt(`Resolved and pinned to its digest · ${app.arch}`),
          },
          {
            action: 'add',
            provider: chosen.provider.name,
            group: `Placement · ${chosen.provider.name}`,
            target: `${target.id}/${name}`,
            subject: t`${chosen.label} ${name} on ${target.ref}`,
            summary: txt(chosen.detail),
            after: txt(values['start'] === true ? 'running' : 'stopped'),
          },
          ...(billable
            ? [
                {
                  action: 'add' as const,
                  provider: 'cloudflare',
                  group: 'Billing',
                  target: `${target.id}/billing`,
                  subject: t`${target.ref}`,
                  summary: txt('Billed per request on the Workers Paid plan'),
                },
              ]
            : []),
          {
            action: 'keep',
            provider: 'orca',
            group: 'Health',
            target: `${name}/health`,
            subject: txt(name),
            summary: txt('orca waits until it is healthy, else rolls back'),
          },
        ],
        rollback: txt('Rollback: if it does not become healthy, orca removes it again.'),
        config: writes(`workloads/${name}.toml`),
      },
      () => {
        const created = workload(
          name,
          runtime,
          target.ref,
          `${target.ref.name} · ${chosen.label}`,
          {
            image: app.image,
            running: values['start'] === true,
            changedAt: now(),
          },
        );
        list.push(created);
        return {
          result: t`${name} is deployed to ${target.ref}`,
          created: { ref: created.ref, target: { kind: 'workload', id: created.ref.id } },
        };
      },
    );
  }

  return {
    'workload.overview'({ scopeId: systemId }) {
      const shown = systemId ? list.filter(w => w.target.id === systemId) : list;
      const attention = shown.flatMap(attentionOf);
      const groups = [...new Set(shown.map(w => w.targetLabel))];
      return page({
        title: txt('Workloads'),
        subtitle: txt('VMs, LXCs, containers and cloud workloads in one list'),
        tiles: [
          tile('running', 'Running', txt(String(shown.filter(w => w.running).length))),
          tile(
            'stopped',
            'Stopped',
            txt(String(shown.filter(w => !w.running).length)),
            shown.some(w => !w.running) ? 'unknown' : 'ok',
          ),
          tile(
            'providers',
            'Providers',
            txt(String(new Set(shown.map(w => info(w).provider.name)).size)),
          ),
        ],
        attention,
        blocks: groups.map((label, i) =>
          rows(
            `target-${String(i)}`,
            label,
            shown.filter(w => w.targetLabel === label).map(workloadRow),
            'Nothing runs here yet',
          ),
        ),
        actions: [
          actions.define({
            id: 'workloads:deploy',
            label: 'Deploy',
            intent: 'primary',
            link: { kind: 'deploy', id: null },
          }),
        ],
      });
    },
    'workload.view'({ workloadId }) {
      const w = byId(workloadId);
      if (!w) return fail(404, 'not_found', 'This workload is not in this fleet');
      const r = info(w);
      return page({
        title: t`${w.ref}`,
        subtitle: t`${r.label} on ${w.target} · ${r.provider.name}`,
        headline: HEALTHY(w) ? txt(w.running ? 'Running' : 'Stopped') : undefined,
        attention: attentionOf(w),
        blocks: [
          facts('facts', 'Workload', [
            fact('target', 'Runs on', t`${w.target}`),
            fact('runtime', 'Runs as', txt(r.label)),
            fact('provider', 'Provider', txt(r.provider.name)),
            fact('source', 'From', txt(w.image)),
            fact('resources', 'Resources', resources(w)),
            ...(w.address ? [fact('address', 'Address', [{ addr: w.address }])] : []),
            fact('config', 'Declared in', t`meerkat ${addr(`workloads/${w.ref.name}.toml`)}`),
          ]),
          capabilities('capabilities', 'What this runtime offers', caps(w)),
          ...(r.snapshots
            ? [
                rows(
                  'snapshots',
                  'Snapshots',
                  w.snapshots.map(name =>
                    row({
                      key: `${w.ref.id}:snap:${name}`,
                      name: txt(name),
                      actions: [
                        actions.define({
                          id: `${w.ref.id}:rollback:${name}`,
                          label: 'Roll back',
                          ariaLabel: t`Roll back ${w.ref} to ${name}`,
                          intent: 'destructive',
                          plan: () => ({
                            tool: 'workload.snapshot',
                            title: t`Roll back ${w.ref} to ${name}`,
                            summary: txt('Everything after the snapshot is lost'),
                            risk: 'destructive',
                            role: 'admin',
                            changes: [
                              {
                                action: 'change',
                                provider: r.provider.name,
                                group: `Workload · ${r.provider.name}`,
                                target: `${w.ref.id}/rollback`,
                                subject: t`${w.ref}`,
                                summary: txt(`Disk and config return to ${name}`),
                              },
                            ],
                            confirmation: {
                              kind: 'typed',
                              phrase: w.ref.name,
                              prompt: txt('Type the workload name to confirm:'),
                            },
                            permanent: txt('Changes made after the snapshot are gone for good.'),
                          }),
                        }),
                      ],
                    }),
                  ),
                  'No snapshots yet',
                  [snapshot(w)],
                ),
              ]
            : []),
        ],
        actions: [
          ...actionsOf(w),
          ...(r.move ? [migrate(w)] : []),
          ...(w.runtime === 'worker' ? [] : [resize(w)]),
        ],
      });
    },
  };
}

export { HOSTS };
