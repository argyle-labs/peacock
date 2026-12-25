import type {
  ContextColumn,
  DnsContext,
  DnsListItem,
  DnsRecord,
  DnsRecordType,
  EntityRoutes,
  InterfaceView,
  MigrationItem,
  MigrationOption,
  MigrationStage,
  MigrationView,
  ProviderHealth,
  Realization,
  RealizationContext,
  RouteInput,
  RouteKindOption,
  RouteRow,
  RouterItem,
  RouterRef,
  RouterSection,
  RouterView,
} from '../../src/lib/proposed/network.ts';
import type {
  AllowedAction,
  Attention,
  HealthLevel,
  Ref,
  RemediationView,
  Text,
  Uuid,
  Status,
} from '../../src/lib/proposed/plan.ts';
import {
  addr,
  createAction,
  deleteAction,
  editAction,
  fail,
  field,
  num,
  option,
  provider,
  ref,
  SYSTEMS,
  t,
  text,
  needAttention,
  txt,
  uid,
  type ActionRegistry,
  type ChangeDraft,
  type DesignHandlers,
  type Failure,
  type PlanRegistry,
} from './plans.ts';
import { GUESTS } from './storage.ts';

const P = {
  adguard: provider('adguard'),
  cloudflare: provider('cloudflare'),
  tailscale: provider('tailscale'),
  caddy: provider('caddy'),
  opnsense: provider('opnsense'),
  openwrt: provider('openwrt-lab'),
  unbound: provider('unbound'),
};

const HOSTS = {
  adguard: ref('0193a6f0-0000-7000-8000-00000000000a', 'guest', 'adguard'),
  caddy: ref('0193a6f0-0000-7000-8000-00000000000b', 'guest', 'caddy'),
  opnsense: ref('0193a6f0-0000-7000-8000-000000000009', 'guest', 'opnsense'),
  openwrt: ref(uid('device:openwrt-lab'), 'system', 'openwrt-lab'),
};

const GITEA = ref('0193a6f0-0000-7000-8000-00000000000e', 'service', 'gitea');

const CONTEXTS: ContextColumn[] = [
  { context: 'internal_dns', label: 'Internal DNS' },
  { context: 'public_dns', label: 'Public DNS' },
  { context: 'tailnet_dns', label: 'Tailnet DNS' },
  { context: 'proxy', label: 'Proxy' },
  { context: 'router', label: 'Router' },
];

const KIND_LABELS: Record<string, string> = {
  fqdn: 'FQDN',
  public_fqdn: 'Public FQDN',
  lan_v4: 'LAN IPv4',
  lan_v6: 'LAN IPv6',
  tailscale_fqdn: 'Tailscale FQDN',
  tailscale_v4: 'Tailscale IPv4',
  tailscale_v6: 'Tailscale IPv6',
};

const ROUTE_KINDS: RouteKindOption[] = Object.entries(KIND_LABELS).map(([kind, label]) => ({
  kind,
  label,
  defaults: {
    id: null,
    kind,
    kindLabel: label,
    value: '',
    port: null,
    scheme: null,
    path: null,
    enabled: true,
    register: false,
    source: 'declared',
    lastSeenAt: null,
  },
}));

const PUBLIC_IP = '203.0.113.7';

interface EntityState {
  entity: Ref;
  kindLabel: string;
  parent: Ref;
  routes: (RouteRow & { drift?: string | null })[];
}

type RealizationState = 'realized' | 'drift' | 'pending' | 'failed' | 'unused';
type InterfaceState = 'up' | 'down' | 'no_carrier';
type AnswerState = 'match' | 'drift' | 'nxdomain';
type ItemState = 'same' | 'mapped' | 'stays_on_source';
type StageState = 'done' | 'current' | 'next';
type MigrationFamily = 'router' | 'internal_dns';
type RouterFeature =
  | 'wans'
  | 'gateways'
  | 'vlans'
  | 'dhcp'
  | 'reservations'
  | 'forwards'
  | 'firewall'
  | 'aliases'
  | 'vpn';

const REALIZED: Record<RealizationState, Status> = {
  realized: { label: 'realized', tone: 'success' },
  drift: { label: 'drift', tone: 'warning' },
  pending: { label: 'pending', tone: 'info' },
  failed: { label: 'failed', tone: 'error' },
  unused: { label: 'not used', tone: 'neutral' },
};
const IFACE: Record<InterfaceState, Status> = {
  up: { label: 'up', tone: 'success' },
  down: { label: 'down', tone: 'error' },
  no_carrier: { label: 'no carrier', tone: 'warning' },
};
const ANSWER: Record<AnswerState, Status> = {
  match: { label: 'matches the route', tone: 'success' },
  drift: { label: 'drift', tone: 'warning' },
  nxdomain: { label: 'no record', tone: 'neutral' },
};
const ITEM: Record<ItemState, Status> = {
  same: { label: 'same', tone: 'success' },
  mapped: { label: 'mapped', tone: 'info' },
  stays_on_source: { label: 'stays on the source', tone: 'warning' },
};
const STAGE: Record<StageState, Status> = {
  done: { label: 'done', tone: 'success' },
  current: { label: 'current', tone: 'accent' },
  next: { label: 'next', tone: 'neutral' },
};

export const isDrift = (r: Realization) => r.status.label === REALIZED.drift.label;
export const isRealized = (r: Realization) => r.status.label === REALIZED.realized.label;

interface ItemView extends Omit<MigrationItem, 'status'> {
  state: ItemState;
}

interface OptionState extends MigrationOption {
  family: MigrationFamily;
}

function realize(
  id: string,
  context: RealizationContext,
  p: Ref | null,
  state: RealizationState,
  detail: Text,
): Realization {
  return { id: uid(`${id}:${context}`), context, provider: p, status: REALIZED[state], detail };
}

function routeRow(
  entity: string,
  kind: string,
  value: string,
  port: number | null,
  register: boolean,
  source: string,
  now: number,
): RouteRow {
  return {
    id: uid(`route:${entity}:${kind}`),
    kind,
    kindLabel: KIND_LABELS[kind] ?? kind,
    value,
    port,
    scheme: kind.endsWith('fqdn') && port === 443 ? 'https' : null,
    path: null,
    enabled: true,
    register,
    source,
    lastSeenAt: now - 60_000,
    realizations: [],
  };
}

function initialEntities(now: number): EntityState[] {
  const service = (
    entity: Ref,
    kindLabel: string,
    parent: Ref,
    octet: number,
    port: number,
    publicName: string | null,
    drift: boolean,
  ): EntityState => {
    const key = entity.name;
    const routes = [
      {
        ...routeRow(key, 'fqdn', `${key}.example.net`, 443, true, 'declared', now),
        drift: drift ? `192.0.2.${String(octet - 1)}` : null,
      },
      ...(publicName ? [routeRow(key, 'public_fqdn', publicName, 443, true, 'declared', now)] : []),
      routeRow(key, 'lan_v4', `192.0.2.${String(octet)}`, port, true, 'proxmox', now),
      routeRow(key, 'lan_v6', `2001:db8:10::${String(octet)}`, port, false, 'autodetect', now),
      routeRow(key, 'tailscale_fqdn', `${key}.tail0000.ts.net`, port, true, 'tailscale', now),
      routeRow(key, 'tailscale_v4', `100.64.0.${String(octet)}`, port, false, 'tailscale', now),
      routeRow(
        key,
        'tailscale_v6',
        `fd00:0:0::${String(octet)}`,
        port,
        false,
        'tailscale',
        now,
      ),
    ];
    return { entity, kindLabel, parent, routes };
  };
  return [
    service(GUESTS.jellyfin, 'LXC', SYSTEMS.frigg, 31, 8096, null, true),
    service(GUESTS.plex, 'Docker', SYSTEMS.baldur, 40, 32400, 'plex.example.net', false),
    service(GITEA, 'Docker', SYSTEMS.baldur, 41, 3000, null, false),
    service(SYSTEMS.willow, 'system', SYSTEMS.willow, 20, 443, null, false),
  ];
}

const FQDN = /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const IPV4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

function invalidRoute(kind: string, value: string): string | null {
  if (!value) return 'Fill in the value, or remove the route.';
  if (kind === 'lan_v4' || kind === 'tailscale_v4')
    return IPV4.test(value)
      ? null
      : `${value}: an IPv4 route takes four numbers from 0 to 255, such as 192.0.2.31`;
  if (kind === 'lan_v6' || kind === 'tailscale_v6')
    return IPV6.test(value) && value.includes(':')
      ? null
      : `${value}: an IPv6 route takes an address such as 2001:db8::31`;
  if (kind in KIND_LABELS)
    return FQDN.test(value)
      ? null
      : `${value}: a name route takes a fully qualified name such as host.example.net`;
  return `${kind} is not a route kind`;
}

interface RecordState {
  id: Uuid;
  name: string;
  type: DnsRecordType;
  value: string;
  provider: Ref;
  context: DnsContext;
  owner: Ref | null;
}

const contextLabels: Record<DnsContext, string> = {
  internal: 'internal',
  public: 'public',
  tailnet: 'tailnet',
};

function initialRecords(): RecordState[] {
  const record = (
    n: number,
    name: string,
    type: DnsRecordType,
    value: string,
    p: Ref,
    context: DnsContext,
    owner: Ref | null,
  ): RecordState => ({
    id: uid(`record:${String(n)}`),
    name,
    type,
    value,
    provider: p,
    context,
    owner,
  });
  return [
    record(2, 'plex.example.net', 'A', '192.0.2.40', P.adguard, 'internal', GUESTS.plex),
    record(3, 'plex.example.net', 'A', PUBLIC_IP, P.cloudflare, 'public', GUESTS.plex),
    record(4, 'gitea.example.net', 'A', '192.0.2.41', P.adguard, 'internal', GITEA),
    record(5, 'example.net', 'MX', '10 mx.mail.example.org', P.cloudflare, 'public', null),
    record(6, '_dmarc.example.net', 'TXT', 'v=DMARC1; p=reject', P.cloudflare, 'public', null),
  ];
}

interface ListState {
  id: Uuid;
  name: string;
  detail: string;
  enabled: boolean;
}

interface RouterObject {
  id: Uuid;
  feature: RouterFeature;
  name: string;
  values: Record<string, string | number | boolean>;
  owner: Ref | null;
  health: HealthLevel | null;
}

const ROUTERS: RouterRef[] = [
  {
    id: uid('router:opnsense'),
    kind: 'router',
    name: 'opnsense',
    product: 'opnsense',
    productLabel: 'OPNsense',
  },
  {
    id: uid('router:openwrt'),
    kind: 'router',
    name: 'openwrt-lab',
    product: 'openwrt',
    productLabel: 'OpenWrt',
  },
];

const FEATURE_FIELDS: Record<
  RouterFeature,
  { title: string; noun: string; fields: [string, string, 'text' | 'number' | 'toggle', boolean][] }
> = {
  wans: {
    title: 'WAN',
    noun: 'WAN',
    fields: [
      ['interface', 'Interface', 'text', false],
      ['address', 'Address', 'text', true],
    ],
  },
  gateways: {
    title: 'Gateways',
    noun: 'gateway',
    fields: [
      ['address', 'Address', 'text', true],
      ['monitor', 'Monitor address', 'text', true],
    ],
  },
  vlans: {
    title: 'VLANs',
    noun: 'VLAN',
    fields: [
      ['tag', 'Tag', 'number', false],
      ['subnet', 'Subnet', 'text', true],
      ['dhcp', 'DHCP', 'toggle', false],
    ],
  },
  dhcp: { title: 'DHCP', noun: 'DHCP range', fields: [['range', 'Range', 'text', true]] },
  reservations: {
    title: 'DHCP reservations',
    noun: 'reservation',
    fields: [
      ['mac', 'MAC', 'text', true],
      ['address', 'Address', 'text', true],
    ],
  },
  forwards: {
    title: 'Port forwards',
    noun: 'port forward',
    fields: [
      ['protocol', 'Protocol', 'text', false],
      ['external', 'External port', 'number', false],
      ['internal', 'Internal address and port', 'text', true],
    ],
  },
  firewall: {
    title: 'Firewall rules',
    noun: 'firewall rule',
    fields: [
      ['action', 'Action (pass or block)', 'text', false],
      ['source', 'Source', 'text', true],
      ['destination', 'Destination', 'text', true],
    ],
  },
  aliases: { title: 'Aliases', noun: 'alias', fields: [['members', 'Members', 'text', true]] },
  vpn: {
    title: 'VPN',
    noun: 'tunnel',
    fields: [
      ['kind', 'Kind', 'text', false],
      ['peer', 'Peer', 'text', true],
    ],
  },
};

function initialRouterObjects(router: RouterRef): RouterObject[] {
  const openwrt = router.product === 'openwrt';
  const o = (
    feature: RouterObject['feature'],
    name: string,
    values: RouterObject['values'],
    owner: Ref | null = null,
    health: HealthLevel | null = null,
  ): RouterObject => ({
    id: uid(`router:${router.name}:${feature}:${name}`),
    feature,
    name,
    values,
    owner,
    health,
  });
  return [
    o(
      'wans',
      openwrt ? 'wan' : 'igc0',
      { interface: openwrt ? 'eth0' : 'igc0', address: openwrt ? '198.51.100.2' : PUBLIC_IP },
      null,
      'ok',
    ),
    o(
      'gateways',
      'WAN_DHCP',
      { address: openwrt ? '198.51.100.1' : '203.0.113.1', monitor: '192.0.2.53' },
      null,
      'ok',
    ),
    o('vlans', 'LAN', { tag: 1, subnet: '192.0.2.0/24', dhcp: true }),
    o('vlans', 'IoT', { tag: 20, subnet: '198.51.100.0/24', dhcp: true }),
    o('vlans', 'Guest', { tag: 30, subnet: '203.0.113.128/25', dhcp: true }),
    o(
      'reservations',
      'jellyfin',
      { mac: 'bc:24:11:00:00:31', address: '192.0.2.31' },
      GUESTS.jellyfin,
    ),
    o('reservations', 'plex', { mac: 'bc:24:11:00:00:40', address: '192.0.2.40' }, GUESTS.plex),
    o(
      'reservations',
      'willow',
      { mac: 'bc:24:11:00:00:20', address: '192.0.2.20' },
      SYSTEMS.willow,
    ),
    o(
      'forwards',
      'https',
      { protocol: 'tcp', external: 443, internal: '192.0.2.80:443' },
      HOSTS.caddy,
    ),
    o(
      'forwards',
      'plex',
      { protocol: 'tcp', external: 32400, internal: '192.0.2.40:32400' },
      GUESTS.plex,
    ),
    o('firewall', 'IoT to LAN', { action: 'block', source: 'IoT net', destination: 'LAN net' }),
    o('firewall', 'media_hosts to storage', {
      action: 'pass',
      source: openwrt ? '192.0.2.31, 192.0.2.40, 192.0.2.7' : 'alias media_hosts',
      destination: '192.0.2.20, 192.0.2.21',
    }),
    ...(openwrt
      ? []
      : [o('aliases', 'media_hosts', { members: '192.0.2.31, 192.0.2.40, 192.0.2.7' })]),
    o(
      'vpn',
      'wg0',
      { kind: 'WireGuard', peer: openwrt ? '198.51.100.9:51820' : '198.51.100.30:51820' },
      null,
      'ok',
    ),
    ...(openwrt
      ? []
      : [o('vpn', 'ovpn1', { kind: 'OpenVPN', peer: '198.51.100.40:1194' }, null, 'critical')]),
  ];
}

const MIGRATION_OPTIONS: OptionState[] = [
  {
    id: uid('migration-option:router'),
    family: 'router',
    label: 'Router and firewall',
    from: P.opnsense,
    fromProduct: 'OPNsense',
    to: [{ provider: P.openwrt, product: 'OpenWrt' }],
    kinds: ['DHCP reservations', 'port forwards', 'firewall rules', 'VLANs', 'static routes'],
  },
  {
    id: uid('migration-option:dns'),
    family: 'internal_dns',
    label: 'Internal DNS',
    from: P.adguard,
    fromProduct: 'AdGuard Home',
    to: [{ provider: P.unbound, product: 'Unbound on OPNsense' }],
    kinds: ['DNS rewrites', 'blocklists'],
  },
];

function migrationItems(family: MigrationFamily): ItemView[] {
  const item = (
    n: number,
    kindLabel: string,
    name: Text,
    source: Text,
    target: Text | null,
    state: ItemState,
    note: Text | null,
  ): ItemView => ({
    id: uid(`migration-item:${family}:${String(n)}`),
    kindLabel,
    name,
    source,
    target,
    state,
    note,
  });
  if (family === 'internal_dns')
    return [
      item(
        1,
        'DNS rewrite',
        [{ addr: 'jellyfin.example.net' }],
        t`rewrite → ${addr('192.0.2.30')}`,
        t`host override → ${addr('192.0.2.31')}`,
        'mapped',
        txt('Uses the route address and clears the drift'),
      ),
      item(
        2,
        'DNS rewrite',
        [{ addr: 'plex.example.net' }],
        t`rewrite → ${addr('192.0.2.40')}`,
        t`host override → ${addr('192.0.2.40')}`,
        'same',
        null,
      ),
      item(
        3,
        'Blocklist',
        txt('AdGuard DNS filter'),
        txt('52,180 rules'),
        txt('DNSBL · 52,180 rules'),
        'same',
        null,
      ),
      item(
        4,
        'Blocklist',
        txt('Parental control'),
        txt('AdGuard service'),
        null,
        'stays_on_source',
        txt('Parental control runs on AdGuard only'),
      ),
    ];
  return [
    item(
      1,
      'VLAN',
      txt('IoT (20)'),
      txt('VLAN 20 on igc1'),
      txt('VLAN 20 on lan.20'),
      'same',
      null,
    ),
    item(
      2,
      'DHCP reservation',
      txt('12 reservations'),
      txt('Kea'),
      txt('dnsmasq host entries'),
      'same',
      null,
    ),
    item(
      3,
      'Port forward',
      txt('plex 32400'),
      t`NAT rdr 32400 → ${addr('192.0.2.40')}`,
      t`firewall4 redirect 32400 → ${addr('192.0.2.40')}`,
      'same',
      null,
    ),
    item(
      4,
      'Firewall rule',
      txt('media_hosts to storage'),
      txt('alias media_hosts'),
      t`${addr('192.0.2.31')}, ${addr('192.0.2.40')}, ${addr('192.0.2.7')}`,
      'mapped',
      txt('OpenWrt expands the alias into its 3 addresses'),
    ),
    item(
      5,
      'Static route',
      txt('PIA port-forward refresh'),
      txt('OPNsense PIA script'),
      null,
      'stays_on_source',
      txt('The PIA port refresh runs on OPNsense only; plex keeps forwarding 32400'),
    ),
  ];
}

type StageKey = 'export' | 'review' | 'stage' | 'cutover';
const STAGE_ORDER: StageKey[] = ['export', 'review', 'stage', 'cutover'];
const STAGE_TEXT: Record<StageKey, [string, string]> = {
  export: ['Export', 'Read the typed model from the source'],
  review: ['Review', 'Per-item diff and capability report'],
  stage: ['Stage', 'Both providers active; the target serves no clients'],
  cutover: ['Cut over', 'The target takes over; the source stays ready for rollback'],
};

interface MigrationState {
  id: Uuid;
  option: OptionState;
  to: Ref;
  toProduct: string;
  at: StageKey | 'finished';
  rolledBack: boolean;
  items: ItemView[];
  acknowledged: Set<Uuid>;
}

export interface NetworkApi {
  addService?: (
    entity: Ref,
    parent: Ref,
    lan: string,
    fqdn: string,
    tailnet: string | null,
    port: number,
  ) => void;
  setFqdn?: (entityId: Uuid, fqdn: string) => void;
  remediation?: (entityId: Uuid) => RemediationView | null;
  routesOf?: (entityId: Uuid) => RouteRow[];
  isService?: (entityId: Uuid) => boolean;
}

export function networkHandlers(
  actions: ActionRegistry,
  plans: PlanRegistry,
  clock: () => Date,
  api: NetworkApi = {},
): DesignHandlers {
  const now = () => clock().getTime();
  const entities = initialEntities(now());
  const records = initialRecords();
  const routerObjects = new Map(ROUTERS.map(r => [r.id, initialRouterObjects(r)]));
  const migrations = new Map<Uuid, MigrationState>();
  const mtu = new Map<string, number>();
  const disabled = new Set<string>();
  const blocklists: ListState[] = [
    {
      id: uid('blocklist:adguard'),
      name: 'AdGuard DNS filter',
      detail: '52,180 rules',
      enabled: true,
    },
    { id: uid('blocklist:oisd'), name: 'OISD small', detail: '41,022 rules', enabled: true },
  ];
  const upstreams: ListState[] = [
    {
      id: uid('upstream:quad9'),
      name: 'tls://dns.quad9.net',
      detail: 'DNS over TLS',
      enabled: true,
    },
    {
      id: uid('upstream:cloudflare'),
      name: 'https://cloudflare-dns.com/dns-query',
      detail: 'DNS over HTTPS',
      enabled: true,
    },
  ];
  const missing = (what: string) => fail(404, 'not_found', `${what} is not in this fleet`);

  const lanOf = (e: EntityState) => e.routes.find(r => r.kind === 'lan_v4')?.value ?? '';
  const hasDrift = (e: EntityState) => e.routes.some(r => r.drift);
  const entityHealth = (e: EntityState): HealthLevel => (hasDrift(e) ? 'warn' : 'ok');

  function realizationsOf(e: EntityState, r: EntityState['routes'][number]): Realization[] {
    const lan = lanOf(e);
    const unused = (c: RealizationContext) =>
      realize(r.id, c, null, 'unused', txt('No record in this context'));
    const isPublic = e.routes.some(x => x.kind === 'public_fqdn');
    const port = e.routes.find(x => x.kind === 'lan_v4')?.port ?? 443;
    switch (r.kind) {
      case 'fqdn':
        return [
          r.drift
            ? realize(
                r.id,
                'internal_dns',
                P.adguard,
                'drift',
                t`Answers ${addr(r.drift)}; the route says ${addr(lan)}`,
              )
            : realize(
                r.id,
                'internal_dns',
                P.adguard,
                'realized',
                t`Rewrite ${addr(r.value)} → ${addr(lan)}`,
              ),
          isPublic
            ? realize(
                r.id,
                'public_dns',
                P.cloudflare,
                'realized',
                t`A ${addr(r.value)} → ${addr(PUBLIC_IP)}`,
              )
            : unused('public_dns'),
          realize(
            r.id,
            'tailnet_dns',
            P.tailscale,
            'realized',
            txt('Split DNS example.net → adguard'),
          ),
          realize(
            r.id,
            'proxy',
            P.caddy,
            'realized',
            t`${addr(r.value)} → ${addr(`${lan}:${String(port)}`)}`,
          ),
          isPublic
            ? realize(r.id, 'router', P.opnsense, 'realized', txt('Forward 443 → caddy'))
            : unused('router'),
        ];
      case 'public_fqdn':
        return [
          unused('internal_dns'),
          realize(
            r.id,
            'public_dns',
            P.cloudflare,
            'realized',
            t`A ${addr(r.value)} → ${addr(PUBLIC_IP)} (proxied off)`,
          ),
          unused('tailnet_dns'),
          realize(
            r.id,
            'proxy',
            P.caddy,
            'realized',
            t`${addr(r.value)} → ${addr(`${lan}:${String(port)}`)}`,
          ),
          realize(r.id, 'router', P.opnsense, 'realized', txt('Forward tcp 443 → caddy')),
        ];
      case 'lan_v4':
        return [
          unused('internal_dns'),
          unused('public_dns'),
          unused('tailnet_dns'),
          unused('proxy'),
          realize(r.id, 'router', P.opnsense, 'realized', t`DHCP reservation → ${addr(r.value)}`),
        ];
      case 'tailscale_fqdn':
        return [
          unused('internal_dns'),
          unused('public_dns'),
          realize(r.id, 'tailnet_dns', P.tailscale, 'realized', txt('MagicDNS')),
          unused('proxy'),
          unused('router'),
        ];
      default:
        return CONTEXTS.map(c => unused(c.context));
    }
  }

  function repairAction(
    e: EntityState,
    intent: 'primary' | 'secondary' = 'primary',
  ): AllowedAction {
    const lan = lanOf(e);
    return actions.define({
      id: `${e.entity.id}:repair`,
      label: 'Repair drift',
      ariaLabel: t`Repair drift of ${e.entity}`,
      intent,
      available: hasDrift(e),
      reason: hasDrift(e) ? null : t`Every route of ${e.entity} is realized`,
      plan: () => ({
        tool: 'route.repair',
        title: t`Repair drift for ${e.entity}`,
        summary: t`adguard rewrites to the route address ${addr(lan)}`,
        risk: 'low',
        role: 'operator',
        changes: e.routes
          .filter(r => r.drift)
          .map(r => ({
            action: 'change' as const,
            provider: 'adguard',
            target: `${r.id}/internal_dns`,
            subject: [{ addr: r.value }],
            summary: txt('Rewrite to the route address'),
            before: [{ addr: r.drift ?? '' }],
            after: [{ addr: lan }],
          })),
        rollback: txt('Rollback: restore the previous rewrite.'),
      }),
      apply: () => {
        for (const r of e.routes) r.drift = null;
        return t`Every route of ${e.entity} is realized`;
      },
    });
  }

  function entityRemediation(e: EntityState): RemediationView | null {
    const drifted = e.routes.find(r => r.drift);
    if (!drifted) return null;
    return {
      id: `${e.entity.id}:remedy`,
      health: 'warn',
      title: t`${addr(drifted.value)}: internal DNS answers ${addr(drifted.drift ?? '')}`,
      cause: t`The adguard rewrite still points at the old address; the route says ${addr(lanOf(e))}`,
      actions: [repairAction(e)],
    };
  }

  const entityHeadline = (e: EntityState): Text =>
    hasDrift(e)
      ? txt('1 drift: internal DNS answers the old address')
      : txt(`${String(e.routes.length)} routes · all realized`);

  function entityView(e: EntityState): EntityRoutes {
    const remedy = entityRemediation(e);
    return {
      entity: e.entity,
      kindLabel: e.kindLabel,
      parent: e.parent,
      health: entityHealth(e),
      headline: entityHeadline(e),
      attention: remedy ? [{ ...remedy, target: { kind: 'entity', id: e.entity.id } }] : [],
      contexts: CONTEXTS,
      routes: e.routes.map(({ drift: _drift, ...r }) => ({
        ...r,
        realizations: realizationsOf(e, { ...r, drift: _drift ?? null }),
      })),
      routeKinds: ROUTE_KINDS,
      actions: [
        actions.define({
          id: `${e.entity.id}:routes`,
          label: 'Edit routes',
          ariaLabel: t`Edit routes of ${e.entity}`,
          editor: { editor: 'routes', subject: e.entity.id },
        }),
        ...(api.isService?.(e.entity.id)
          ? [
              actions.define({
                id: `${e.entity.id}:service`,
                label: 'Open the service',
                ariaLabel: t`Open the service ${e.entity}`,
                link: { kind: 'service', id: e.entity.id },
              }),
            ]
          : []),
      ],
    };
  }

  function routePlan(e: EntityState, inputs: RouteInput[]) {
    for (const [i, input] of inputs.entries()) {
      const problem = invalidRoute(input.kind, input.value.trim());
      if (problem) return fail(422, 'invalid', problem, `routes.${String(i)}`);
      if (
        input.port !== null &&
        input.port !== undefined &&
        (!Number.isInteger(input.port) || input.port < 1 || input.port > 65_535)
      )
        return fail(
          422,
          'invalid',
          'A port is a whole number from 1 to 65535.',
          `routes.${String(i)}`,
        );
    }
    const changes: ChangeDraft[] = [];
    const lan = lanOf(e);
    for (const input of inputs) {
      const current = e.routes.find(r => r.id === input.id);
      const value = input.value.trim();
      const action = current ? ('change' as const) : ('add' as const);
      const before = current ? [{ addr: current.value }] : null;
      const after = [{ addr: value }];
      const same =
        current?.value === value &&
        current.port === input.port &&
        current.register === input.register;
      if (same) continue;
      const subject = txt(KIND_LABELS[input.kind] ?? input.kind);
      if (!input.register) {
        changes.push({
          action,
          provider: 'orca',
          group: 'orca',
          target: `${e.entity.id}/routes/${input.kind}`,
          subject,
          summary: txt('Route recorded, not registered with any provider'),
          before,
          after,
        });
        continue;
      }
      if (input.kind === 'lan_v4')
        changes.push(
          {
            action,
            provider: 'opnsense',
            group: 'Router',
            target: `${e.entity.id}/reservation`,
            subject: t`${e.entity}`,
            summary: txt('DHCP reservation'),
            before,
            after,
          },
          {
            action,
            provider: 'adguard',
            group: 'Internal DNS',
            target: `${e.entity.id}/rewrite`,
            subject: [{ addr: `${e.entity.name}.example.net` }],
            summary: txt('Internal DNS rewrite'),
            before,
            after,
          },
          {
            action,
            provider: 'caddy',
            group: 'Proxy',
            target: `${e.entity.id}/upstream`,
            subject: [{ addr: `${e.entity.name}.example.net` }],
            summary: txt('Proxy upstream'),
            before,
            after,
          },
        );
      else if (input.kind === 'public_fqdn')
        changes.push(
          {
            action,
            provider: 'cloudflare',
            group: 'Public DNS',
            target: `${e.entity.id}/public`,
            subject: after,
            summary: t`Public A record → ${addr(PUBLIC_IP)}`,
            before,
            after,
          },
          {
            action,
            provider: 'caddy',
            group: 'Proxy',
            target: `${e.entity.id}/public-site`,
            subject: after,
            summary: txt('Public site with a certificate'),
            before,
            after,
          },
          {
            action: 'keep',
            provider: 'opnsense',
            group: 'Router',
            target: 'forward/443',
            subject: after,
            summary: txt('Forward 443 → caddy is already in place'),
          },
        );
      else if (input.kind === 'fqdn')
        changes.push(
          {
            action,
            provider: 'adguard',
            group: 'Internal DNS',
            target: `${e.entity.id}/rewrite`,
            subject: after,
            summary: t`Internal DNS rewrite → ${addr(lan)}`,
            before,
            after,
          },
          {
            action,
            provider: 'caddy',
            group: 'Proxy',
            target: `${e.entity.id}/site`,
            subject: after,
            summary: txt('Proxy site with a certificate'),
            before,
            after,
          },
        );
      else
        changes.push({
          action,
          provider: 'orca',
          group: 'orca',
          target: `${e.entity.id}/routes/${input.kind}`,
          subject,
          summary: txt('Route recorded'),
          before,
          after,
        });
    }
    for (const r of e.routes)
      if (!inputs.some(i => i.id === r.id))
        changes.push({
          action: 'remove',
          provider: 'orca',
          group: 'orca',
          target: r.id,
          subject: txt(KIND_LABELS[r.kind] ?? r.kind),
          summary: txt('Route removed; its provider records are removed with it'),
          before: [{ addr: r.value }],
        });
    if (!changes.length) return fail(422, 'invalid', 'Change at least one route to preview.');
    const providers = new Set(changes.map(c => c.provider));
    return plans.add(
      {
        tool: 'route.plan',
        title: t`Change the routes of ${e.entity}`,
        summary: t`${changes.length} changes on ${providers.size} providers`,
        risk: providers.has('cloudflare') ? 'high' : 'medium',
        role: 'operator',
        changes,
        rollback: txt('Rollback: every provider returns to the previous values.'),
      },
      () => {
        e.routes = inputs.map(input => {
          const current = e.routes.find(r => r.id === input.id);
          return {
            ...(current ??
              routeRow(
                e.entity.name,
                input.kind,
                input.value.trim(),
                input.port ?? null,
                input.register ?? false,
                'declared',
                now(),
              )),
            ...input,
            kindLabel: input.kindLabel ?? KIND_LABELS[input.kind] ?? input.kind,
            id:
              current?.id ??
              uid(`route:${e.entity.name}:${input.kind}:${String(now())}:${input.value}`),
            value: input.value.trim(),
            realizations: [],
            drift: null,
          };
        });
        return t`${e.entity} routes changed on ${providers.size} providers`;
      },
    );
  }

  const providers = (): ProviderHealth[] => {
    const drift = entities.some(hasDrift);
    const p = (
      provider: Ref,
      role: string,
      host: Ref,
      health: HealthLevel,
      detail: Text,
    ): ProviderHealth => ({
      id: uid(`provider-health:${provider.name}`),
      provider,
      role,
      host,
      health,
      detail,
      actions: [
        editAction(actions, {
          id: uid(`provider-settings:${provider.name}`),
          noun: 'provider',
          name: t`${provider}`,
          provider: provider.name,
          tool: 'provider.update',
          fields: [
            field({
              id: 'credential',
              label: 'Credential',
              kind: 'secret_ref',
              value: `secret:${provider.name}.api`,
              help: txt('A secret reference, such as secret:adguard.api'),
            }),
          ],
          validate: values =>
            text(values, 'credential').startsWith('secret:')
              ? null
              : fail(
                  422,
                  'invalid',
                  'A credential is a secret reference that starts with secret:',
                  'credential',
                ),
          save: () => undefined,
        }),
      ],
    });
    return [
      p(
        P.adguard,
        'Internal DNS',
        HOSTS.adguard,
        drift ? 'warn' : 'ok',
        drift ? txt('1 rewrite drifted') : txt('Every rewrite matches its route'),
      ),
      p(P.cloudflare, 'Public DNS', SYSTEMS.loki, 'ok', txt('2 public records')),
      p(P.tailscale, 'Tailnet DNS', SYSTEMS.loki, 'ok', txt('Split DNS example.net → adguard')),
      p(P.caddy, 'Reverse proxy', HOSTS.caddy, 'ok', txt('14 sites')),
      p(
        P.opnsense,
        'Router',
        HOSTS.opnsense,
        ROUTERS[0] && routerAttention(ROUTERS[0]).length ? 'warn' : 'ok',
        txt('Gateway · WAN up'),
      ),
    ];
  };

  const SYSTEMS_WITH_INTERFACES = [SYSTEMS.frigg, SYSTEMS.loki, SYSTEMS.willow];

  function interfacesOf(system: Ref): InterfaceView[] {
    const octet = system.id === SYSTEMS.loki.id ? 12 : system.id === SYSTEMS.willow.id ? 20 : 10;
    const manager = system.id === SYSTEMS.willow.id ? 'unraid' : 'proxmox';
    const make = (
      name: string,
      kind: InterfaceView['kind'],
      kindLabel: string,
      state: InterfaceState,
      speed: string | null,
      mac: string | null,
      addresses: ['v4' | 'v6', string][],
      members: string[],
      carries: string[],
    ): InterfaceView => {
      const key = `${system.id}/${name}`;
      const id = uid(`iface:${key}`);
      const value = mtu.get(key) ?? (kind === 'tailscale' ? 1280 : 1500);
      const off = disabled.has(key);
      const gateway = system.id === SYSTEMS.loki.id && name === 'vmbr0';
      const physical = kind === 'ethernet' || kind === 'tailscale';
      const health: HealthLevel = state === 'no_carrier' && !off ? 'warn' : 'ok';
      const editMtu = actions.define({
        id: `${id}:edit`,
        label: 'Edit',
        ariaLabel: t`Edit ${addr(name)} on ${system}`,
        form: {
          title: t`Edit ${addr(name)} on ${system}`,
          fields: [
            field({
              id: 'mtu',
              label: 'MTU',
              kind: 'number',
              value,
              required: true,
              help: txt('From 1280 to 9216'),
            }),
          ],
        },
        plan: values => {
          const next = num(values, 'mtu');
          if (next === null || !Number.isInteger(next) || next < 1280 || next > 9216)
            return fail(422, 'invalid', 'The MTU is a whole number from 1280 to 9216.', 'mtu');
          return {
            tool: 'network.interface.update',
            title: t`Set MTU ${String(next)} on ${addr(name)} on ${system}`,
            summary: t`${system} applies the MTU and checks in on the mesh`,
            risk: 'high',
            role: 'admin',
            changes: [
              {
                action: 'change',
                provider: manager,
                target: key,
                subject: t`${system} ${addr(name)}`,
                summary: txt('Interface MTU'),
                before: txt(String(value)),
                after: txt(String(next)),
              },
            ],
            refusals: gateway
              ? [
                  {
                    subject: t`${addr(name)} on ${system}`,
                    reason: t`${system} runs the gateway (${HOSTS.opnsense}); its bridge changes from the console on ${system}`,
                  },
                ]
              : [],
            rollback: t`Rollback: reverts in 120 s unless ${system} answers on the mesh.`,
          };
        },
        apply: values => {
          mtu.set(key, num(values, 'mtu') ?? value);
          return t`${addr(name)} on ${system} runs MTU ${String(num(values, 'mtu') ?? value)} · ${system} answered on the mesh, change kept`;
        },
      });
      const toggle = actions.define({
        id: `${id}:${off ? 'resume' : 'pause'}`,
        label: off ? 'Enable' : 'Disable',
        ariaLabel: t`${off ? 'Enable' : 'Disable'} ${addr(name)} on ${system}`,
        intent: health === 'warn' ? 'primary' : 'secondary',
        available: !gateway,
        reason: gateway
          ? t`${system} runs the gateway; this bridge changes from the console`
          : null,
        plan: () => ({
          tool: 'network.interface.update',
          title: t`${off ? 'Enable' : 'Disable'} ${addr(name)} on ${system}`,
          summary: off
            ? txt('The port comes up and is monitored again')
            : txt('The port goes down and is no longer monitored'),
          risk: 'medium',
          role: 'admin',
          changes: [
            {
              action: 'change',
              provider: manager,
              target: key,
              subject: t`${system} ${addr(name)}`,
              summary: txt('Admin state'),
              before: txt(off ? 'disabled' : 'enabled'),
              after: txt(off ? 'enabled' : 'disabled'),
            },
          ],
          rollback: t`Rollback: reverts in 120 s unless ${system} answers on the mesh.`,
        }),
        apply: () => {
          if (off) disabled.delete(key);
          else disabled.add(key);
          return t`${addr(name)} on ${system} is ${off ? 'enabled' : 'disabled'}`;
        },
      });
      const remove = deleteAction(actions, {
        id,
        noun: 'interface',
        name: t`${addr(name)}`,
        provider: manager,
        tool: 'network.interface.delete',
        available: !physical && !gateway,
        reason: physical ? 'It is a physical port' : gateway ? 'It carries the gateway' : null,
        remove: () => undefined,
      });
      const iface: InterfaceView = {
        id,
        name,
        kind,
        kindLabel,
        status: IFACE[off ? 'down' : state],
        health,
        summary: txt(
          [speed, `MTU ${String(value)}`, off ? 'disabled' : null].filter(Boolean).join(' · '),
        ),
        mac,
        addresses: addresses.map(([, cidr]) => ({
          id: uid(`addr:${key}:${cidr}`),
          cidr,
        })),
        members: members.map(m => ({ id: uid(`iface:${system.id}/${m}`), name: m })),
        carries,
        actions: [editMtu, toggle, remove],
        remediation:
          health === 'warn'
            ? {
                id: `${id}:remedy`,
                health,
                title: t`${addr(name)} on ${system} has no carrier`,
                cause: txt('No link for 2 days and nothing is configured on it'),
                actions: [toggle],
              }
            : null,
      };
      return iface;
    };
    return [
      make(
        'enp1s0',
        'ethernet',
        'Ethernet',
        'up',
        system.id === SYSTEMS.willow.id ? '10 Gb/s' : '2.5 Gb/s',
        `bc:24:11:00:01:${String(octet)}`,
        [],
        [],
        [],
      ),
      make(
        'vmbr0',
        'bridge',
        'Bridge',
        'up',
        null,
        `bc:24:11:00:01:${String(octet)}`,
        [
          ['v4', `192.0.2.${String(octet)}/24`],
          ['v6', `2001:db8:10::${String(octet)}/64`],
        ],
        ['enp1s0'],
        ['LAN IPv4', 'LAN IPv6'],
      ),
      make(
        'vmbr0.20',
        'vlan',
        'VLAN 20',
        'up',
        null,
        null,
        [['v4', `198.51.100.${String(octet)}/24`]],
        ['vmbr0'],
        [],
      ),
      make(
        'tailscale0',
        'tailscale',
        'Tailscale',
        'up',
        null,
        null,
        [
          ['v4', `100.64.0.${String(octet)}/32`],
          ['v6', `fd00:0:0::${String(octet)}/128`],
        ],
        [],
        ['Tailscale IPv4', 'Tailscale IPv6', 'Tailscale FQDN'],
      ),
      make(
        'enp2s0',
        'ethernet',
        'Ethernet',
        'no_carrier',
        null,
        `bc:24:11:00:02:${String(octet)}`,
        [],
        [],
        [],
      ),
    ];
  }

  function routerItem(router: RouterRef, o: RouterObject, objects: RouterObject[]): RouterItem {
    const spec = FEATURE_FIELDS[o.feature];
    const masked = (key: string) => spec.fields.find(f => f[0] === key)?.[3] === true;
    const summary: Text = spec.fields.flatMap(([key, label], i) => {
      const value = o.values[key];
      const shown = typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value ?? '');
      return [
        ...(i ? [{ text: ' · ' }] : []),
        { text: `${label} ` },
        masked(key) ? { addr: shown } : { text: shown },
      ];
    });
    const down = o.health === 'critical';
    const restart = actions.define({
      id: `${o.id}:restart`,
      label: t`Restart ${o.name}`,
      intent: down ? 'primary' : 'secondary',
      plan: () => ({
        tool: 'network.router.vpn.restart',
        title: t`Restart ${o.name} on ${router}`,
        summary: txt('The tunnel reconnects; traffic over it pauses for a few seconds'),
        risk: 'medium',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: router.name,
            target: o.id,
            subject: txt(o.name),
            summary: txt('Tunnel restart'),
          },
        ],
      }),
      apply: () => {
        o.health = 'ok';
        return t`${o.name} is up`;
      },
    });
    return {
      id: o.id,
      name: txt(o.name),
      summary,
      health: o.health,
      owner: o.owner,
      actions: [
        ...(o.feature === 'vpn' ? [restart] : []),
        editAction(actions, {
          id: o.id,
          noun: spec.noun,
          name: txt(o.name),
          provider: router.name,
          tool: `network.router.${o.feature}.update`,
          fields: spec.fields.map(([key, label, kind, isMasked]) =>
            field({
              id: key,
              label,
              kind,
              value: o.values[key] ?? (kind === 'toggle' ? false : ''),
              masked: isMasked,
            }),
          ),
          save: values => {
            for (const [key] of spec.fields) {
              const v = values[key];
              if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
                o.values[key] = v;
            }
          },
        }),
        deleteAction(actions, {
          id: o.id,
          noun: spec.noun,
          name: txt(o.name),
          provider: router.name,
          tool: `network.router.${o.feature}.delete`,
          available: o.feature !== 'wans',
          reason: o.feature === 'wans' ? 'The gateway needs its WAN' : null,
          remove: () => {
            objects.splice(objects.indexOf(o), 1);
          },
        }),
      ],
    };
  }

  function routerAttention(router: RouterRef): Attention[] {
    const objects = routerObjects.get(router.id) ?? [];
    return objects
      .filter(o => o.health === 'critical')
      .map(o => {
        const item = routerItem(router, o, objects);
        return {
          id: `${o.id}:remedy`,
          health: 'critical' as const,
          title: t`${o.name} site link is down`,
          cause: t`No handshake for 25 minutes; the peer at ${addr(String(o.values['peer'] ?? ''))} stopped answering`,
          actions: item.actions.filter(a => a.id.endsWith(':restart') || a.id.endsWith(':edit')),
          target: { kind: 'router' as const, id: router.id },
        };
      });
  }

  function routerView(id: Uuid): RouterView {
    const router = ROUTERS.find(r => r.id === id) ??
      ROUTERS[0] ?? {
        id,
        kind: 'router',
        name: 'router',
        product: 'opnsense',
        productLabel: 'OPNsense',
      };
    const openwrt = router.product === 'openwrt';
    const objects = routerObjects.get(router.id) ?? [];
    const attention = routerAttention(router);
    const sections: RouterSection[] = (Object.keys(FEATURE_FIELDS) as RouterFeature[])
      .filter(feature => feature !== 'dhcp')
      .map(feature => {
        const spec = FEATURE_FIELDS[feature];
        const unsupported = openwrt && feature === 'aliases';
        return {
          id: uid(`section:${router.id}:${feature}`),
          title: spec.title,
          note: unsupported
            ? txt('OpenWrt has no aliases; orca expands each alias into its addresses in the rules')
            : null,
          items: objects
            .filter(o => o.feature === feature)
            .map(o => routerItem(router, o, objects)),
          actions: [
            createAction(actions, {
              id: `${router.id}:${feature}`,
              noun: spec.noun,
              label: `Add ${/^[aeiou]/i.test(spec.noun) ? 'an' : 'a'} ${spec.noun}`,
              provider: router.name,
              tool: `network.router.${feature}.create`,
              available: !unsupported,
              reason: unsupported ? 'OpenWrt has no aliases' : null,
              fields: [
                field({ id: 'name', label: 'Name', kind: 'text', value: '', required: true }),
                ...spec.fields.map(([key, label, kind, isMasked]) =>
                  field({
                    id: key,
                    label,
                    kind,
                    value: kind === 'toggle' ? false : kind === 'number' ? 0 : '',
                    masked: isMasked,
                  }),
                ),
              ],
              validate: values =>
                text(values, 'name')
                  ? null
                  : fail(422, 'invalid', `Name the ${spec.noun}.`, 'name'),
              describe: values => txt(text(values, 'name')),
              create: values => {
                const fresh: RouterObject['values'] = {};
                for (const [key] of spec.fields) {
                  const v = values[key];
                  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
                    fresh[key] = v;
                }
                objects.push({
                  id: uid(`router:${router.name}:${feature}:${text(values, 'name')}`),
                  feature,
                  name: text(values, 'name'),
                  values: fresh,
                  owner: null,
                  health: feature === 'vpn' ? 'ok' : null,
                });
              },
            }),
          ],
        };
      });
    const down = objects.filter(o => o.health === 'critical').length;
    return {
      router,
      host: openwrt ? HOSTS.openwrt : HOSTS.opnsense,
      routers: ROUTERS,
      health: down ? 'critical' : 'ok',
      headline: down
        ? txt(needAttention(down))
        : txt(openwrt ? 'Lab router · staged, serving no clients' : 'Gateway · WAN up 21 days'),
      tiles: [
        {
          id: 'wan',
          label: 'WAN',
          value: txt(openwrt ? 'up · 14 ms' : 'up · 9 ms, 0% loss'),
          health: 'ok',
          target: null,
        },
        {
          id: 'dhcp',
          label: 'DHCP',
          value: txt(openwrt ? '0 leases' : '47 leases'),
          health: 'ok',
          target: null,
        },
        {
          id: 'forwards',
          label: 'Forwards',
          value: txt(String(objects.filter(o => o.feature === 'forwards').length)),
          health: 'ok',
          target: null,
        },
        {
          id: 'vpn',
          label: 'VPN',
          value: txt(
            `${String(objects.filter(o => o.feature === 'vpn' && o.health === 'ok').length)} up · ${String(down)} down`,
          ),
          health: down ? 'critical' : 'ok',
          target: null,
        },
      ],
      attention,
      capabilities: [
        ['vlans', 'VLANs', true, '3 VLANs'],
        ['dhcp', 'DHCP', true, openwrt ? 'dnsmasq' : 'Kea'],
        ['reservations', 'Reservations', true, '12 reservations'],
        ['forwards', 'Port forwards', true, openwrt ? 'firewall4 redirects' : 'NAT rules'],
        ['firewall', 'Firewall rules', true, openwrt ? 'firewall4 zones' : 'pf rules'],
        [
          'aliases',
          'Aliases',
          !openwrt,
          openwrt ? 'OpenWrt expands each alias into its addresses' : '1 alias',
        ],
        ['gateways', 'Gateways', true, '1 WAN'],
        ['vpn', 'VPN', true, openwrt ? 'WireGuard only' : 'WireGuard and OpenVPN'],
      ].map(([feature, label, supported, detail]) => ({
        id: uid(`capability:${router.id}:${String(feature)}`),
        label: String(label),
        supported: supported === true,
        detail: txt(String(detail)),
      })),
      sections,
    };
  }

  const jellyfin = () => entities.find(e => e.entity.id === GUESTS.jellyfin.id);

  function recordsView(): DnsRecord[] {
    const j = jellyfin();
    const fromRoute: DnsRecord[] = j
      ? [
          {
            id: uid('record:1'),
            name: 'jellyfin.example.net',
            type: 'A',
            value: j.routes.find(r => r.kind === 'fqdn')?.drift ?? lanOf(j),
            provider: P.adguard,
            context: 'internal',
            contextLabel: contextLabels.internal,
            owner: j.entity,
            drift: j.routes.some(r => r.drift) ? t`The route says ${addr(lanOf(j))}` : null,
            actions: [
              actions.define({
                id: `${uid('record:1')}:route`,
                label: 'Change on the route',
                ariaLabel: t`Change ${addr('jellyfin.example.net')} on the route`,
                link: { kind: 'entity', id: j.entity.id },
              }),
            ],
          },
        ]
      : [];
    return [
      ...fromRoute,
      ...records.map(r => ({
        id: r.id,
        name: r.name,
        type: r.type,
        value: r.value,
        provider: r.provider,
        context: r.context,
        contextLabel: contextLabels[r.context],
        owner: r.owner,
        drift: null,
        actions: r.owner
          ? [
              actions.define({
                id: `${r.id}:route`,
                label: 'Change on the route',
                ariaLabel: t`Change ${addr(r.name)} on the route`,
                link: { kind: 'entity', id: r.owner.id },
              }),
            ]
          : [
              editAction(actions, {
                id: r.id,
                noun: 'record',
                name: [{ addr: r.name }],
                provider: r.provider.name,
                tool: 'dns.record.update',
                fields: [
                  field({
                    id: 'value',
                    label: 'Value',
                    kind: 'text',
                    value: r.value,
                    required: true,
                    masked: true,
                  }),
                ],
                validate: values =>
                  text(values, 'value')
                    ? null
                    : fail(422, 'invalid', 'The record needs a value.', 'value'),
                save: values => {
                  r.value = text(values, 'value');
                },
                risk: r.context === 'public' ? 'high' : 'low',
              }),
              deleteAction(actions, {
                id: r.id,
                noun: 'record',
                name: [{ addr: r.name }],
                provider: r.provider.name,
                tool: 'dns.record.delete',
                remove: () => records.splice(records.indexOf(r), 1),
              }),
            ],
      })),
    ];
  }

  function recordCreate(): AllowedAction {
    const dnsProviders = [P.adguard, P.cloudflare, P.tailscale];
    return actions.define({
      id: 'dns:create',
      label: 'Add a record',
      form: {
        title: 'Add a record',
        fields: [
          field({
            id: 'provider',
            label: 'Provider',
            kind: 'select',
            value: P.adguard.id,
            required: true,
            options: dnsProviders.map(p => option(p.id, p.name)),
          }),
          field({
            id: 'name',
            label: 'Record name',
            kind: 'text',
            value: '',
            required: true,
            masked: true,
            help: txt('A fully qualified name, such as host.example.net'),
          }),
          field({
            id: 'type',
            label: 'Type',
            kind: 'select',
            value: 'A',
            required: true,
            options: (['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'SRV'] as const).map(x => option(x, x)),
          }),
          field({
            id: 'value',
            label: 'Value',
            kind: 'text',
            value: '',
            required: true,
            masked: true,
          }),
        ],
      },
      plan: values => {
        const p = dnsProviders.find(x => x.id === text(values, 'provider'));
        if (!p) return fail(422, 'invalid', 'Choose a provider.', 'provider');
        const name = text(values, 'name').toLowerCase();
        if (!FQDN.test(name))
          return fail(
            422,
            'invalid',
            `${name || 'The name'}: a record takes a fully qualified name such as host.example.net`,
            'name',
          );
        const type = text(values, 'type');
        const owned = entities.find(e => e.routes.some(r => r.value === name));
        if (owned)
          return fail(
            409,
            'refused',
            `${name} belongs to the routes of ${owned.entity.name}; change it on the route`,
            'name',
          );
        if (!text(values, 'value'))
          return fail(422, 'invalid', 'The record needs a value, such as 192.0.2.50.', 'value');
        return {
          tool: 'dns.record.create',
          title: t`Add ${type} ${addr(name)} on ${p}`,
          summary: t`${p} answers ${addr(name)} with ${addr(text(values, 'value'))}`,
          risk: p.id === P.cloudflare.id ? 'high' : 'low',
          role: 'operator',
          changes: [
            {
              action: 'add',
              provider: p.name,
              target: `${p.id}/${name}/${type}`,
              subject: [{ addr: name }],
              summary: txt(`${type} record`),
              after: [{ addr: text(values, 'value') }],
            },
          ],
          rollback: txt('Rollback: delete the record.'),
        };
      },
      apply: values => {
        const p = dnsProviders.find(x => x.id === text(values, 'provider')) ?? P.adguard;
        const type = text(values, 'type') as DnsRecordType;
        records.push({
          id: uid(`record:${text(values, 'name')}:${type}`),
          name: text(values, 'name').toLowerCase(),
          type,
          value: text(values, 'value'),
          provider: p,
          context:
            p.id === P.cloudflare.id ? 'public' : p.id === P.tailscale.id ? 'tailnet' : 'internal',
          owner: null,
        });
        return t`${type} ${addr(text(values, 'name'))} is on ${p}`;
      },
    });
  }

  function listItems(kind: 'blocklist' | 'upstream', items: ListState[]): DnsListItem[] {
    return items.map(item => ({
      id: item.id,
      name: kind === 'upstream' ? [{ addr: item.name }] : txt(item.name),
      summary: txt(item.detail),
      enabled: item.enabled,
      actions: [
        editAction(actions, {
          id: item.id,
          noun: kind,
          name: kind === 'upstream' ? [{ addr: item.name }] : txt(item.name),
          provider: 'adguard',
          tool: `dns.${kind}.update`,
          fields: [
            field({
              id: 'name',
              label: kind === 'upstream' ? 'Address' : 'Name',
              kind: 'text',
              value: item.name,
              required: true,
              masked: kind === 'upstream',
            }),
            field({ id: 'enabled', label: 'Enabled', kind: 'toggle', value: item.enabled }),
          ],
          save: values => {
            item.name = text(values, 'name');
            item.enabled = values['enabled'] === true;
          },
          risk: 'low',
        }),
        deleteAction(actions, {
          id: item.id,
          noun: kind,
          name: txt(item.name),
          provider: 'adguard',
          tool: `dns.${kind}.delete`,
          remove: () => items.splice(items.indexOf(item), 1),
        }),
      ],
    }));
  }

  const listCreate = (kind: 'blocklist' | 'upstream', items: ListState[]) =>
    createAction(actions, {
      id: `dns:${kind}`,
      noun: kind,
      label: kind === 'upstream' ? 'Add an upstream' : 'Add a blocklist',
      provider: 'adguard',
      tool: `dns.${kind}.create`,
      fields: [
        field({
          id: 'name',
          label: kind === 'upstream' ? 'Address' : 'List URL',
          kind: 'text',
          value: '',
          required: true,
          masked: true,
        }),
      ],
      validate: values =>
        text(values, 'name')
          ? null
          : fail(
              422,
              'invalid',
              kind === 'upstream'
                ? 'Fill in the upstream, such as tls://dns.quad9.net.'
                : 'Fill in the list URL.',
              'name',
            ),
      describe: values => [{ addr: text(values, 'name') }],
      create: values => {
        items.push({
          id: uid(`${kind}:${text(values, 'name')}`),
          name: text(values, 'name'),
          detail: kind === 'upstream' ? 'Added by operator' : 'Fetching rules',
          enabled: true,
        });
      },
    });

  function migrationView(m: MigrationState): MigrationView {
    const at = m.at === 'finished' ? STAGE_ORDER.length : STAGE_ORDER.indexOf(m.at);
    const stages: MigrationStage[] = STAGE_ORDER.map((key, i) => ({
      id: uid(`stage:${m.id}:${key}`),
      title: STAGE_TEXT[key][0],
      detail: txt(STAGE_TEXT[key][1]),
      status: STAGE[i < at ? 'done' : i === at ? 'current' : 'next'],
      current: i === at,
    }));
    const from = m.option.from;
    const moving = m.items.filter(i => i.state !== 'stays_on_source');
    const attention: Attention[] = m.items
      .filter(i => i.state === 'stays_on_source' && !m.acknowledged.has(i.id))
      .map(i => ({
        id: `${i.id}:remedy`,
        health: 'warn',
        title: t`${i.name} has no equivalent on ${m.to}`,
        cause: i.note,
        target: { kind: 'migration', id: m.id },
        actions: [
          actions.define({
            id: `${i.id}:keep`,
            label: t`Keep it on ${from}`,
            ariaLabel: t`Keep ${i.name} on ${from}`,
            intent: 'primary',
            plan: () => ({
              tool: 'network.migration.item.keep',
              title: t`Keep ${i.name} on ${from}`,
              summary: t`${from} keeps running ${i.name} after the cut-over`,
              risk: 'low',
              role: 'admin',
              changes: [
                {
                  action: 'keep',
                  provider: from.name,
                  target: `${m.id}/${i.id}`,
                  subject: i.name,
                  summary: t`Stays on ${from}`,
                },
              ],
            }),
            apply: () => {
              m.acknowledged.add(i.id);
              return t`${i.name} stays on ${from}`;
            },
          }),
        ],
      }));
    const stage = actions.define({
      id: `${m.id}:stage`,
      label: t`Stage on ${m.to}`,
      intent: 'primary',
      plan: () => ({
        tool: 'network.migration.stage',
        title: t`Stage ${moving.length} items on ${m.to}`,
        summary: t`${m.to} gets the items and serves no clients; ${from} serves every client`,
        risk: 'medium',
        role: 'admin',
        changes: moving.map(i => ({
          action: 'add' as const,
          provider: m.to.name,
          target: `${m.id}/${i.id}`,
          subject: i.name,
          summary: i.state === 'mapped' && i.note ? i.note : txt('Imported as is'),
          before: i.source,
          after: i.target,
        })),
        rollback: t`Rollback: delete the staged copy on ${m.to}.`,
      }),
      apply: () => {
        m.at = 'cutover';
        return t`Staged on ${m.to}: both active, ${from} serves every client`;
      },
    });
    const cutover = actions.define({
      id: `${m.id}:cutover`,
      label: t`Cut over to ${m.to}`,
      intent: 'destructive',
      available: attention.length === 0,
      reason: attention.length
        ? txt('Decide what happens to the items that stay on the source first')
        : null,
      plan: () => ({
        tool: 'network.migration.cutover',
        title: t`Cut over from ${from} to ${m.to}`,
        summary: t`${m.to} takes over; ${from} keeps its configuration for rollback`,
        risk: 'high',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: 'orca',
            target: `${m.id}/clients`,
            subject: txt(m.option.family === 'router' ? 'clients' : 'resolvers'),
            summary:
              m.option.family === 'router'
                ? t`DHCP points clients at ${m.to}`
                : t`adguard forwards to ${m.to}; tailscale split DNS follows`,
            before: t`${from}`,
            after: t`${m.to}`,
          },
          {
            action: 'keep',
            provider: 'orca',
            target: `${SYSTEMS.loki.id}/gateway`,
            subject: t`${SYSTEMS.loki} gateway`,
            summary: txt('Stays up the whole time; nothing restarts it'),
          },
        ],
        rollback: t`Rollback: ${from} becomes the active provider again.`,
      }),
      apply: () => {
        m.at = 'finished';
        return t`${m.to} took over from ${from}`;
      },
    });
    const rollback = actions.define({
      id: `${m.id}:rollback`,
      label: t`Roll back to ${from}`,
      intent: 'destructive',
      plan: () => ({
        tool: 'network.migration.rollback',
        title: t`Roll back to ${from}`,
        summary: t`${from} becomes the active provider again; ${m.to} keeps its staged copy`,
        risk: 'high',
        role: 'admin',
        changes: [
          {
            action: 'change',
            provider: 'orca',
            target: `${m.id}/clients`,
            subject: txt(m.option.family === 'router' ? 'clients' : 'resolvers'),
            summary: t`Point back at ${from}`,
            before: t`${m.to}`,
            after: t`${from}`,
          },
          {
            action: 'keep',
            provider: 'orca',
            target: `${SYSTEMS.loki.id}/gateway`,
            subject: t`${SYSTEMS.loki} gateway`,
            summary: txt('Stays up; the gateway is never taken down by a rollback'),
          },
        ],
        confirmation: {
          kind: 'typed',
          phrase: `migration/${from.name}`,
          prompt: txt('Type the migration path to confirm:'),
        },
        rollback: t`Rollback: cut over to ${m.to} again.`,
      }),
      apply: () => {
        m.at = 'review';
        m.rolledBack = true;
        return t`${from} is active again`;
      },
    });
    const actionsNow =
      m.at === 'review'
        ? [stage]
        : m.at === 'cutover'
          ? [cutover]
          : m.at === 'finished'
            ? [rollback]
            : [];
    const headline: Text =
      m.at === 'finished'
        ? t`${m.to} is active · ${from} is ready for rollback`
        : m.rolledBack
          ? t`Rolled back: ${from} is active again; ${m.to} keeps the staged copy`
          : m.at === 'cutover'
            ? t`Staged on ${m.to}: both active, ${from} serves every client`
            : t`${m.items.length} items from ${m.option.fromProduct} to ${m.toProduct}`;
    return {
      id: m.id,
      title: t`${m.option.fromProduct} → ${m.toProduct}`,
      from,
      to: m.to,
      health: attention.length || m.rolledBack ? 'warn' : 'ok',
      headline,
      attention,
      counts: txt(
        `${String(m.items.filter(i => i.state === 'same').length)} same · ${String(m.items.filter(i => i.state === 'mapped').length)} mapped · ${String(m.items.filter(i => i.state === 'stays_on_source').length)} stay on the source`,
      ),
      items: m.items.map(({ state, ...i }) => ({ ...i, status: ITEM[state] })),
      stages,
      rollback: t`${m.option.fromProduct} keeps its configuration until you finish; rollback restores it as the active provider.`,
      actions: actionsNow,
    };
  }

  const resolveFailure = (name: string): Failure =>
    fail(
      422,
      'invalid',
      `${name || 'The name'}: a name is fully qualified, such as host.example.net`,
      'name',
    );

  api.addService = (entity, parent, lan, fqdn, tailnet, port) => {
    const key = entity.name;
    entities.push({
      entity,
      kindLabel: 'LXC',
      parent,
      routes: [
        { ...routeRow(key, 'fqdn', fqdn, 443, true, 'declared', now()), drift: null },
        routeRow(key, 'lan_v4', lan, port, true, 'proxmox', now()),
        ...(tailnet
          ? [
              routeRow(
                key,
                'tailscale_fqdn',
                `${tailnet}.tail0000.ts.net`,
                port,
                true,
                'tailscale',
                now(),
              ),
            ]
          : []),
      ],
    });
  };
  api.setFqdn = (entityId, fqdn) => {
    const route = entities.find(e => e.entity.id === entityId)?.routes.find(r => r.kind === 'fqdn');
    if (route) route.value = fqdn;
  };
  api.remediation = entityId => {
    const e = entities.find(x => x.entity.id === entityId);
    return e ? entityRemediation(e) : null;
  };
  api.routesOf = entityId => {
    const e = entities.find(x => x.entity.id === entityId);
    return e ? entityView(e).routes : [];
  };

  return {
    'route.index'() {
      const drift = entities.filter(hasDrift).length;
      const total = entities.reduce((sum, e) => sum + e.routes.length, 0);
      const attention = entities.flatMap(e => {
        const r = entityRemediation(e);
        return r ? [{ ...r, target: { kind: 'entity' as const, id: e.entity.id } }] : [];
      });
      const routerAttn = ROUTERS[0] ? routerAttention(ROUTERS[0]) : [];
      return {
        health: drift || routerAttn.length ? 'warn' : 'ok',
        headline: txt(
          drift + routerAttn.length
            ? needAttention(drift + routerAttn.length)
            : 'Every route is realized',
        ),
        tiles: [
          { id: 'routes', label: 'Routes', value: txt(String(total)), health: 'ok', target: null },
          {
            id: 'drift',
            label: 'Drift',
            value: txt(String(drift)),
            health: drift ? 'warn' : 'ok',
            target: null,
          },
          {
            id: 'router',
            label: 'Router',
            value: txt(routerAttn.length ? 'opnsense · 1 tunnel down' : 'opnsense · WAN up'),
            health: routerAttn.length ? 'critical' : 'ok',
            target: { kind: 'router', id: ROUTERS[0]?.id ?? null },
          },
          {
            id: 'dns',
            label: 'DNS',
            value: txt(drift ? '1 drift' : 'in sync'),
            health: drift ? 'warn' : 'ok',
            target: { kind: 'dns', id: null },
          },
        ],
        attention: [...attention, ...routerAttn],
        providers: providers(),
        entities: entities.map(e => ({
          entity: e.entity,
          kindLabel: e.kindLabel,
          parent: e.parent,
          health: entityHealth(e),
          headline: entityHeadline(e),
          primary: e.routes[0]?.value ?? '',
          routes: e.routes.length,
        })),
      };
    },
    'route.view'({ entityId }) {
      const e = entities.find(x => x.entity.id === entityId);
      return e ? entityView(e) : missing('entity');
    },
    'route.plan'({ entityId, routes }) {
      const e = entities.find(x => x.entity.id === entityId);
      return e ? routePlan(e, routes) : missing('entity');
    },
    'network.interface.list'({ scopeId: systemId }) {
      const system = SYSTEMS_WITH_INTERFACES.find(s => s.id === systemId) ?? SYSTEMS.frigg;
      const list = interfacesOf(system);
      const attention = list.flatMap(i =>
        i.remediation
          ? [{ ...i.remediation, target: { kind: 'interfaces' as const, id: system.id } }]
          : [],
      );
      return {
        system,
        systems: SYSTEMS_WITH_INTERFACES,
        manager:
          system.id === SYSTEMS.willow.id
            ? 'Unraid network settings'
            : 'Proxmox network (ifupdown2)',
        health: attention.length ? 'warn' : 'ok',
        headline: txt(
          `${String(list.filter(i => i.status.label === IFACE.up.label).length)} up · ${needAttention(attention.length)}${system.id === SYSTEMS.loki.id ? ' · loki runs the gateway' : ''}`,
        ),
        attention,
        interfaces: list,
        actions: [
          createAction(actions, {
            id: `${system.id}:vlan`,
            noun: 'VLAN',
            label: 'Add a VLAN',
            provider: system.id === SYSTEMS.willow.id ? 'unraid' : 'proxmox',
            tool: 'network.interface.create',
            fields: [
              field({
                id: 'parent',
                label: 'Parent',
                kind: 'select',
                value: '',
                required: true,
                options: list
                  .filter(i => i.kind === 'bridge' || i.kind === 'ethernet')
                  .map(i => option(i.name, i.name)),
              }),
              field({
                id: 'tag',
                label: 'VLAN tag',
                kind: 'number',
                value: 0,
                required: true,
                help: txt('From 1 to 4094'),
              }),
              field({
                id: 'address',
                label: 'Address',
                kind: 'text',
                value: '',
                masked: true,
                help: txt('CIDR, such as 198.51.100.10/24; empty for none'),
              }),
            ],
            validate: values => {
              const tag = num(values, 'tag');
              if (!text(values, 'parent'))
                return fail(422, 'invalid', 'Choose the parent interface.', 'parent');
              return tag === null || !Number.isInteger(tag) || tag < 1 || tag > 4094
                ? fail(422, 'invalid', 'The VLAN tag is a whole number from 1 to 4094.', 'tag')
                : null;
            },
            describe: values => txt(`${text(values, 'parent')}.${text(values, 'tag')}`),
            create: () => undefined,
          }),
        ],
      };
    },
    'network.router.view'({ routerId }) {
      return routerView(routerId ?? ROUTERS[0]?.id ?? '');
    },
    'dns.view'() {
      const j = jellyfin();
      const drift = j && hasDrift(j) ? 1 : 0;
      const attention: Attention[] =
        j && drift
          ? [
              {
                id: `${j.entity.id}:dns`,
                health: 'warn',
                title: t`${addr('jellyfin.example.net')} answers ${addr(j.routes.find(r => r.drift)?.drift ?? '')} on adguard`,
                cause: t`The route says ${addr(lanOf(j))}`,
                actions: [repairAction(j)],
                target: { kind: 'entity', id: j.entity.id },
              },
            ]
          : [];
      return {
        health: drift ? 'warn' : 'ok',
        headline: txt(drift ? '1 record differs from its route' : 'Every record matches its route'),
        attention,
        providers: providers().filter(p => p.role.endsWith('DNS')),
        records: recordsView(),
        recordNote: txt(
          'Records owned by a route change on that route. Other records change here.',
        ),
        blocklists: listItems('blocklist', blocklists),
        upstreams: listItems('upstream', upstreams),
        actions: [recordCreate()],
        blocklistActions: [listCreate('blocklist', blocklists)],
        upstreamActions: [listCreate('upstream', upstreams)],
      };
    },
    'dns.resolve'({ name }) {
      const clean = name.trim().toLowerCase();
      if (!FQDN.test(clean)) return resolveFailure(clean);
      const entity = entities.find(e => e.routes.some(r => r.value === clean));
      const view = recordsView();
      const internal = view.find(r => r.name === clean && r.context === 'internal');
      const pub = view.find(r => r.name === clean && r.context === 'public');
      const expectedLan = entity ? lanOf(entity) : null;
      const isPublic =
        entity?.routes.some(r => r.kind === 'public_fqdn' && r.value === clean) ?? false;
      const answer = (
        context: DnsContext,
        resolver: Text,
        values: string[],
        expected: string[],
      ) => {
        const state =
          values.length === 0 && expected.length === 0
            ? ('nxdomain' as const)
            : values.join() === expected.join()
              ? ('match' as const)
              : ('drift' as const);
        return {
          id: uid(`answer:${clean}:${context}`),
          context,
          contextLabel:
            context === 'internal' ? 'Internal' : context === 'public' ? 'Public' : 'Tailnet',
          resolver,
          values,
          status: ANSWER[state],
          note: state === 'drift' ? t`Route says ${addr(expected.join(', '))}` : null,
        };
      };
      const internalValues = internal ? [internal.value] : [];
      const expected = expectedLan ? [expectedLan] : [];
      const answers = [
        answer('internal', t`${P.adguard}`, internalValues, expected),
        answer('tailnet', t`${P.tailscale} → ${P.adguard}`, internalValues, expected),
        answer('public', t`${P.cloudflare}`, pub ? [pub.value] : [], isPublic ? [PUBLIC_IP] : []),
      ];
      return {
        name: clean,
        owner: entity?.entity ?? null,
        answers,
        remediation:
          entity && answers.some(a => a.status.label === ANSWER.drift.label)
            ? {
                id: `${entity.entity.id}:resolve`,
                health: 'warn',
                title: t`${addr(clean)} answers differently from its route`,
                cause: t`adguard still has the old rewrite`,
                actions: [repairAction(entity)],
              }
            : null,
      };
    },
    'network.migration.options'() {
      return {
        options: MIGRATION_OPTIONS.map(({ family: _family, ...o }) => o),
        active: [...migrations.values()].map(m => {
          const v = migrationView(m);
          return { id: v.id, title: v.title, headline: v.headline, health: v.health };
        }),
      };
    },
    'network.migration.plan'({ optionId, toId }) {
      const opt = MIGRATION_OPTIONS.find(o => o.id === optionId);
      const to = opt?.to.find(x => x.provider.id === toId);
      if (!opt || !to)
        return fail(422, 'invalid', 'Choose a destination this provider can migrate to.', 'toId');
      const id = uid(`migration:${opt.family}`);
      const m: MigrationState = {
        id,
        option: opt,
        to: to.provider,
        toProduct: to.product,
        at: 'review',
        rolledBack: false,
        items: migrationItems(opt.family),
        acknowledged: new Set(),
      };
      migrations.set(id, m);
      return migrationView(m);
    },
    'network.migration.view'({ migrationId }) {
      const m = migrations.get(migrationId);
      return m ? migrationView(m) : missing('migration');
    },
  };
}
