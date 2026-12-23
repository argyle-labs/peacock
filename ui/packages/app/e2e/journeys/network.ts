import type {
  DnsRecord,
  EntityRoutes,
  InterfaceList,
  InterfaceView,
  MigrationItem,
  MigrationOption,
  MigrationStage,
  MigrationView,
  ProviderHealth,
  Realization,
  RouteIndexRow,
  RouteKind,
  RouteRow,
  RouterRef,
  RouterView,
} from '../../src/lib/proposed/network.ts';
import type { Health, Ref } from '../../src/lib/proposed/plan.ts';
import { fail, SYSTEMS, type DesignHandlers, type PlanRegistry } from './plans.ts';

const LXC_LOKI_ADGUARD: Ref = { id: '0193a6f0-0000-7000-8000-00000000000a', name: 'adguard' };
const LXC_LOKI_CADDY: Ref = { id: '0193a6f0-0000-7000-8000-00000000000b', name: 'caddy' };
const VM_LOKI_OPNSENSE: Ref = { id: '0193a6f0-0000-7000-8000-000000000009', name: 'opnsense' };

const providers: ProviderHealth[] = [
  {
    name: 'adguard',
    role: 'Internal DNS',
    system: LXC_LOKI_ADGUARD,
    health: 'warn',
    detail: '1 rewrite drifted',
  },
  {
    name: 'cloudflare',
    role: 'Public DNS',
    system: SYSTEMS.loki,
    health: 'ok',
    detail: '2 public records',
  },
  {
    name: 'tailscale',
    role: 'Tailnet DNS',
    system: SYSTEMS.loki,
    health: 'ok',
    detail: 'Split DNS example.net → adguard',
  },
  {
    name: 'caddy',
    role: 'Reverse proxy',
    system: LXC_LOKI_CADDY,
    health: 'ok',
    detail: '14 sites',
  },
  {
    name: 'opnsense',
    role: 'Router',
    system: VM_LOKI_OPNSENSE,
    health: 'ok',
    detail: 'Gateway · WAN up',
  },
];

const real = (
  context: Realization['context'],
  provider: string,
  state: Realization['state'],
  detail: string,
): Realization => ({ context, provider, state, detail });

const unused = (context: Realization['context']): Realization =>
  real(context, '', 'unused', 'This route has no record in this context');

interface EntityState extends EntityRoutes {
  primary: string;
}

function service(
  id: string,
  name: string,
  kind: EntityRoutes['entity']['kind'],
  parent: Ref,
  octet: number,
  port: number,
  publicName: string | null,
  drift: boolean,
): EntityState {
  const fqdn = `${name}.example.net`;
  const lan = `192.0.2.${String(octet)}`;
  const routes: RouteRow[] = [
    {
      id: `${id}-fqdn`,
      kind: 'fqdn',
      value: fqdn,
      port: 443,
      source: 'declared',
      register: true,
      realizations: [
        drift
          ? real(
              'internal_dns',
              'adguard',
              'drift',
              `Answers 192.0.2.${String(octet - 1)}; the route says ${lan}`,
            )
          : real('internal_dns', 'adguard', 'realized', `Rewrite ${fqdn} → ${lan}`),
        publicName
          ? real('public_dns', 'cloudflare', 'realized', `A ${fqdn} → 203.0.113.7`)
          : unused('public_dns'),
        real('tailnet_dns', 'tailscale', 'realized', 'Split DNS example.net → adguard'),
        real('proxy', 'caddy', 'realized', `${fqdn} → ${lan}:${String(port)}`),
        publicName
          ? real('router', 'opnsense', 'realized', `Forward 443 → caddy`)
          : unused('router'),
      ],
    },
    {
      id: `${id}-lan4`,
      kind: 'lan_v4',
      value: lan,
      port,
      source: 'proxmox',
      register: true,
      realizations: [
        unused('internal_dns'),
        unused('public_dns'),
        unused('tailnet_dns'),
        unused('proxy'),
        real('router', 'opnsense', 'realized', `DHCP reservation bc:24:11:00:00:${String(octet)}`),
      ],
    },
    {
      id: `${id}-lan6`,
      kind: 'lan_v6',
      value: `2001:db8:10::${String(octet)}`,
      port,
      source: 'autodetect',
      register: false,
      realizations: [
        unused('internal_dns'),
        unused('public_dns'),
        unused('tailnet_dns'),
        unused('proxy'),
        unused('router'),
      ],
    },
    {
      id: `${id}-tsfqdn`,
      kind: 'tailscale_fqdn',
      value: `${name}.tail0000.ts.net`,
      port,
      source: 'tailscale',
      register: true,
      realizations: [
        unused('internal_dns'),
        unused('public_dns'),
        real('tailnet_dns', 'tailscale', 'realized', 'MagicDNS'),
        unused('proxy'),
        unused('router'),
      ],
    },
    {
      id: `${id}-ts4`,
      kind: 'tailscale_v4',
      value: `100.64.0.${String(octet)}`,
      port,
      source: 'tailscale',
      register: false,
      realizations: [
        unused('internal_dns'),
        unused('public_dns'),
        unused('tailnet_dns'),
        unused('proxy'),
        unused('router'),
      ],
    },
    {
      id: `${id}-ts6`,
      kind: 'tailscale_v6',
      value: `fd7a:115c:a1e0::${String(octet)}`,
      port,
      source: 'tailscale',
      register: false,
      realizations: [
        unused('internal_dns'),
        unused('public_dns'),
        unused('tailnet_dns'),
        unused('proxy'),
        unused('router'),
      ],
    },
  ];
  if (publicName)
    routes.splice(1, 0, {
      id: `${id}-public`,
      kind: 'public_fqdn',
      value: publicName,
      port: 443,
      source: 'declared',
      register: true,
      realizations: [
        unused('internal_dns'),
        real('public_dns', 'cloudflare', 'realized', `A ${publicName} → 203.0.113.7 (proxied off)`),
        unused('tailnet_dns'),
        real('proxy', 'caddy', 'realized', `${publicName} → ${lan}:${String(port)}`),
        real('router', 'opnsense', 'realized', `Forward tcp 443 → caddy`),
      ],
    });
  const driftCount = routes.flatMap(r => r.realizations).filter(x => x.state === 'drift').length;
  return {
    entity: { id, name, kind },
    parent,
    primary: fqdn,
    health: driftCount ? 'warn' : 'ok',
    headline: driftCount
      ? `${String(driftCount)} drift: internal DNS answers the old address`
      : `${String(routes.length)} routes · all realized`,
    routes,
  };
}

function initialEntities(): EntityState[] {
  return [
    service(
      '0193a6f0-0000-7000-8000-000000000008',
      'jellyfin',
      'lxc',
      SYSTEMS.frigg,
      31,
      8096,
      null,
      true,
    ),
    service(
      '0193a6f0-0000-7000-8000-00000000000d',
      'plex',
      'container',
      SYSTEMS.baldur,
      40,
      32400,
      'plex.example.net',
      false,
    ),
    service(
      '0193a6f0-0000-7000-8000-00000000000e',
      'gitea',
      'container',
      SYSTEMS.baldur,
      41,
      3000,
      null,
      false,
    ),
    service(SYSTEMS.willow.id, 'willow', 'system', SYSTEMS.willow, 20, 443, null, false),
  ];
}

function interfacesOf(system: Ref): InterfaceList {
  const isLoki = system.id === SYSTEMS.loki.id;
  const octet = isLoki ? 12 : system.id === SYSTEMS.willow.id ? 20 : 10;
  const list: InterfaceView[] = [
    {
      name: 'enp1s0',
      kind: 'ethernet',
      state: 'up',
      speedMbps: system.id === SYSTEMS.willow.id ? 10_000 : 2_500,
      mtu: 1500,
      mac: `bc:24:11:00:01:${String(octet)}`,
      addresses: [],
      members: [],
      vlanId: null,
      carries: [],
    },
    {
      name: 'vmbr0',
      kind: 'bridge',
      state: 'up',
      speedMbps: null,
      mtu: 1500,
      mac: `bc:24:11:00:01:${String(octet)}`,
      addresses: [
        { family: 'v4', cidr: `192.0.2.${String(octet)}/24` },
        { family: 'v6', cidr: `2001:db8:10::${String(octet)}/64` },
      ],
      members: ['enp1s0'],
      vlanId: null,
      carries: ['lan_v4', 'lan_v6'],
    },
    {
      name: 'vmbr0.20',
      kind: 'vlan',
      state: 'up',
      speedMbps: null,
      mtu: 1500,
      mac: null,
      addresses: [{ family: 'v4', cidr: `198.51.100.${String(octet)}/24` }],
      members: ['vmbr0'],
      vlanId: 20,
      carries: [],
    },
    {
      name: 'tailscale0',
      kind: 'tailscale',
      state: 'up',
      speedMbps: null,
      mtu: 1280,
      mac: null,
      addresses: [
        { family: 'v4', cidr: `100.64.0.${String(octet)}/32` },
        { family: 'v6', cidr: `fd7a:115c:a1e0::${String(octet)}/128` },
      ],
      members: [],
      vlanId: null,
      carries: ['tailscale_v4', 'tailscale_v6', 'tailscale_fqdn'],
    },
    {
      name: 'enp2s0',
      kind: 'ethernet',
      state: 'no_carrier',
      speedMbps: null,
      mtu: 1500,
      mac: `bc:24:11:00:02:${String(octet)}`,
      addresses: [],
      members: [],
      vlanId: null,
      carries: [],
    },
  ];
  return {
    system,
    systems: [SYSTEMS.frigg, SYSTEMS.loki, SYSTEMS.willow],
    manager:
      system.id === SYSTEMS.willow.id ? 'Unraid network settings' : 'Proxmox network (ifupdown2)',
    health: 'ok',
    headline: isLoki
      ? '4 up · 1 without carrier · loki runs the gateway'
      : '4 up · 1 without carrier',
    editable: true,
    interfaces: list,
  };
}

const routerRefs: RouterRef[] = [
  { id: 'router-opnsense', name: 'opnsense', product: 'opnsense' },
  { id: 'router-openwrt', name: 'openwrt-lab', product: 'openwrt' },
];

function routerOf(id: string): RouterView {
  const openwrt = id === 'router-openwrt';
  const router = routerRefs.find(r => r.id === id) ??
    routerRefs[0] ?? { id, name: id, product: 'opnsense' };
  const capabilities = [
    { feature: 'vlans' as const, label: 'VLANs', supported: true, detail: '3 VLANs' },
    {
      feature: 'dhcp' as const,
      label: 'DHCP',
      supported: true,
      detail: openwrt ? 'dnsmasq' : 'Kea',
    },
    {
      feature: 'reservations' as const,
      label: 'Reservations',
      supported: true,
      detail: '12 reservations',
    },
    {
      feature: 'forwards' as const,
      label: 'Port forwards',
      supported: true,
      detail: openwrt ? 'firewall4 redirects' : 'NAT rules',
    },
    {
      feature: 'firewall' as const,
      label: 'Firewall rules',
      supported: true,
      detail: openwrt ? 'firewall4 zones' : 'pf rules',
    },
    {
      feature: 'aliases' as const,
      label: 'Aliases',
      supported: !openwrt,
      detail: openwrt ? 'OpenWrt expands each alias into its addresses' : '4 aliases',
    },
    { feature: 'gateways' as const, label: 'Gateways', supported: true, detail: '1 WAN' },
    {
      feature: 'vpn' as const,
      label: 'VPN',
      supported: true,
      detail: openwrt ? 'WireGuard only' : 'WireGuard and OpenVPN',
    },
  ];
  return {
    router,
    system: openwrt ? { id: 'device-openwrt', name: 'openwrt-lab' } : VM_LOKI_OPNSENSE,
    routers: routerRefs,
    health: 'ok',
    headline: openwrt ? 'Lab router · staged, serving no clients' : 'Gateway · WAN up 21 days',
    tiles: [
      { label: 'WAN', value: openwrt ? 'up · 14 ms' : 'up · 9 ms', health: 'ok', target: null },
      { label: 'DHCP', value: openwrt ? '0 leases' : '47 leases', health: 'ok', target: null },
      { label: 'Forwards', value: '2', health: 'ok', target: null },
      { label: 'VPN', value: openwrt ? '1 up' : '2 up', health: 'ok', target: null },
    ],
    capabilities,
    wans: [
      {
        name: openwrt ? 'wan' : 'igc0',
        health: 'ok',
        latencyMs: openwrt ? 14 : 9,
        lossPct: 0,
        address: openwrt ? '198.51.100.2' : '203.0.113.7',
      },
    ],
    vlans: [
      { id: 1, name: 'LAN', subnet: '192.0.2.0/24', dhcp: true },
      { id: 20, name: 'IoT', subnet: '198.51.100.0/24', dhcp: true },
      { id: 30, name: 'Guest', subnet: '203.0.113.128/25', dhcp: true },
    ],
    leases: openwrt ? 0 : 47,
    reservations: [
      {
        name: 'jellyfin',
        mac: 'bc:24:11:00:00:31',
        address: '192.0.2.31',
        routeEntity: '0193a6f0-0000-7000-8000-000000000008',
      },
      {
        name: 'plex',
        mac: 'bc:24:11:00:00:40',
        address: '192.0.2.40',
        routeEntity: '0193a6f0-0000-7000-8000-00000000000d',
      },
      {
        name: 'willow',
        mac: 'bc:24:11:00:00:20',
        address: '192.0.2.20',
        routeEntity: SYSTEMS.willow.id,
      },
    ],
    forwards: [
      {
        name: 'https',
        protocol: 'tcp',
        external: '443',
        internal: '192.0.2.80:443',
        routeEntity: '0193a6f0-0000-7000-8000-00000000000d',
      },
      {
        name: 'plex',
        protocol: 'tcp',
        external: '32400',
        internal: '192.0.2.40:32400',
        routeEntity: '0193a6f0-0000-7000-8000-00000000000d',
      },
    ],
    rules: [
      { name: 'IoT to LAN', action: 'block', source: 'IoT net', destination: 'LAN net' },
      {
        name: 'media_hosts to storage',
        action: 'pass',
        source: openwrt ? '192.0.2.31, 192.0.2.40, 192.0.2.7' : 'alias media_hosts',
        destination: '192.0.2.20, 192.0.2.21',
      },
    ],
    vpns: openwrt
      ? [{ name: 'wg0', kind: 'WireGuard', health: 'ok', detail: '1 peer · handshake 40 s ago' }]
      : [
          { name: 'wg0', kind: 'WireGuard', health: 'ok', detail: 'PIA · handshake 1 min ago' },
          { name: 'ovpn1', kind: 'OpenVPN', health: 'ok', detail: 'Site link · up 6 days' },
        ],
  };
}

function initialRecords(): DnsRecord[] {
  return [
    {
      id: 'r-1',
      name: 'jellyfin.example.net',
      type: 'A',
      value: '192.0.2.30',
      provider: 'adguard',
      context: 'internal',
      routeEntity: '0193a6f0-0000-7000-8000-000000000008',
      drift: 'The route says 192.0.2.31',
    },
    {
      id: 'r-2',
      name: 'plex.example.net',
      type: 'A',
      value: '192.0.2.40',
      provider: 'adguard',
      context: 'internal',
      routeEntity: '0193a6f0-0000-7000-8000-00000000000d',
      drift: null,
    },
    {
      id: 'r-3',
      name: 'plex.example.net',
      type: 'A',
      value: '203.0.113.7',
      provider: 'cloudflare',
      context: 'public',
      routeEntity: '0193a6f0-0000-7000-8000-00000000000d',
      drift: null,
    },
    {
      id: 'r-4',
      name: 'gitea.example.net',
      type: 'A',
      value: '192.0.2.41',
      provider: 'adguard',
      context: 'internal',
      routeEntity: '0193a6f0-0000-7000-8000-00000000000e',
      drift: null,
    },
    {
      id: 'r-5',
      name: 'example.net',
      type: 'MX',
      value: '10 mx.mail.example.org',
      provider: 'cloudflare',
      context: 'public',
      routeEntity: null,
      drift: null,
    },
    {
      id: 'r-6',
      name: '_dmarc.example.net',
      type: 'TXT',
      value: 'v=DMARC1; p=reject',
      provider: 'cloudflare',
      context: 'public',
      routeEntity: null,
      drift: null,
    },
    {
      id: 'r-7',
      name: 'example.net',
      type: 'CNAME',
      value: 'split DNS → adguard',
      provider: 'tailscale',
      context: 'tailnet',
      routeEntity: null,
      drift: null,
    },
  ];
}

const FQDN = /^(?=.{1,253}$)(?:[a-z0-9_](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const IPV4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

function invalidRoute(kind: RouteKind, value: string): string | null {
  if (kind === 'lan_v4' || kind === 'tailscale_v4')
    return IPV4.test(value)
      ? null
      : `${value}: an IPv4 route takes four numbers from 0 to 255, such as 192.0.2.31`;
  if (kind === 'lan_v6' || kind === 'tailscale_v6')
    return IPV6.test(value) && value.includes(':')
      ? null
      : `${value}: an IPv6 route takes an address such as 2001:db8::31`;
  return FQDN.test(value)
    ? null
    : `${value}: a name route takes a fully qualified name such as host.example.net`;
}

function migrationOptions(): MigrationOption[] {
  return [
    {
      family: 'router',
      label: 'Router and firewall',
      from: { name: 'opnsense', product: 'OPNsense' },
      to: [{ name: 'openwrt-lab', product: 'OpenWrt' }],
      kinds: ['dhcp_reservation', 'port_forward', 'firewall_rule', 'vlan', 'static_route'],
    },
    {
      family: 'internal_dns',
      label: 'Internal DNS',
      from: { name: 'adguard', product: 'AdGuard Home' },
      to: [{ name: 'unbound', product: 'Unbound on OPNsense' }],
      kinds: ['dns_rewrite', 'blocklist'],
    },
  ];
}

function migrationItems(family: MigrationView['family']): MigrationItem[] {
  if (family === 'internal_dns')
    return [
      {
        id: 'm-1',
        kind: 'dns_rewrite',
        name: 'jellyfin.example.net',
        source: 'rewrite → 192.0.2.30',
        target: 'host override → 192.0.2.31',
        status: 'mapped',
        note: 'Uses the route address and clears the drift',
      },
      {
        id: 'm-2',
        kind: 'dns_rewrite',
        name: 'plex.example.net',
        source: 'rewrite → 192.0.2.40',
        target: 'host override → 192.0.2.40',
        status: 'same',
        note: '',
      },
      {
        id: 'm-3',
        kind: 'dns_rewrite',
        name: '*.apps.example.net',
        source: 'wildcard rewrite → 192.0.2.80',
        target: 'local-zone redirect → 192.0.2.80',
        status: 'mapped',
        note: 'Unbound serves wildcards as a redirect zone',
      },
      {
        id: 'm-4',
        kind: 'blocklist',
        name: 'AdGuard DNS filter',
        source: '52,180 rules',
        target: 'DNSBL · 52,180 rules',
        status: 'same',
        note: '',
      },
      {
        id: 'm-5',
        kind: 'blocklist',
        name: 'Parental control',
        source: 'AdGuard service',
        target: null,
        status: 'refused',
        note: 'Parental control runs on AdGuard only; it stays there',
      },
    ];
  return [
    {
      id: 'm-1',
      kind: 'vlan',
      name: 'IoT (20)',
      source: 'VLAN 20 on igc1',
      target: 'VLAN 20 on lan.20',
      status: 'same',
      note: '',
    },
    {
      id: 'm-2',
      kind: 'dhcp_reservation',
      name: '12 reservations',
      source: 'Kea',
      target: 'dnsmasq host entries',
      status: 'same',
      note: '',
    },
    {
      id: 'm-3',
      kind: 'port_forward',
      name: 'plex 32400',
      source: 'NAT rdr 32400 → 192.0.2.40',
      target: 'firewall4 redirect 32400 → 192.0.2.40',
      status: 'same',
      note: '',
    },
    {
      id: 'm-4',
      kind: 'firewall_rule',
      name: 'media_hosts to storage',
      source: 'alias media_hosts',
      target: '192.0.2.31, 192.0.2.40, 192.0.2.7',
      status: 'mapped',
      note: 'OpenWrt expands the alias into its 3 addresses',
    },
    {
      id: 'm-5',
      kind: 'static_route',
      name: 'PIA port-forward refresh',
      source: 'OPNsense PIA script',
      target: null,
      status: 'refused',
      note: 'PIA port refresh runs on OPNsense only; plex keeps forwarding 32400',
    },
  ];
}

const stages = (current: MigrationStage['id'] | 'finished'): MigrationStage[] => {
  const order: MigrationStage['id'][] = ['export', 'review', 'stage', 'cutover'];
  const titles: Record<MigrationStage['id'], [string, string]> = {
    export: ['Export', 'Read the typed model from the source'],
    review: ['Review', 'Per-item diff and capability report'],
    stage: ['Stage', 'Both providers active; the target serves no clients'],
    cutover: ['Cut over', 'The target takes over; the source stays ready for rollback'],
  };
  const at = current === 'finished' ? order.length : order.indexOf(current);
  return order.map((id, i) => ({
    id,
    title: titles[id][0],
    detail: titles[id][1],
    state: i < at ? 'done' : i === at ? 'current' : 'next',
  }));
};

export function networkHandlers(plans: PlanRegistry): DesignHandlers {
  const entities = initialEntities();
  const records = initialRecords();
  const migrations = new Map<string, MigrationView>();
  const mtu = new Map<string, number>();
  const missing = (what: string) => fail(404, 'not_found', `${what} is not in this fleet`);
  const entityHealth = (): Health => (entities.some(e => e.health !== 'ok') ? 'warn' : 'ok');
  const view = (e: EntityState): EntityRoutes => ({
    entity: e.entity,
    parent: e.parent,
    health: e.health,
    headline: e.headline,
    routes: e.routes,
  });
  const repairDrift = (e: EntityState) => {
    const lan = e.routes.find(r => r.kind === 'lan_v4')?.value ?? '';
    for (const r of e.routes)
      r.realizations = r.realizations.map(x =>
        x.state === 'drift'
          ? { ...x, state: 'realized', detail: `Rewrite ${r.value} → ${lan}` }
          : x,
      );
    e.health = 'ok';
    e.headline = `${String(e.routes.length)} routes · all realized`;
    for (const rec of records)
      if (rec.routeEntity === e.entity.id && rec.context === 'internal') {
        rec.value = lan;
        rec.drift = null;
      }
  };

  return {
    'route.index'() {
      const drift = entities.filter(e => e.health !== 'ok').length;
      const total = entities.reduce((sum, e) => sum + e.routes.length, 0);
      const rows: RouteIndexRow[] = entities.map(e => ({
        entity: e.entity,
        parent: e.parent,
        health: e.health,
        headline: e.headline,
        primary: e.primary,
        routes: e.routes.length,
      }));
      return {
        health: entityHealth(),
        headline: drift ? `${String(drift)} entity has drift` : 'Every route is realized',
        tiles: [
          { label: 'Routes', value: String(total), health: 'ok', target: null },
          { label: 'Drift', value: String(drift), health: drift ? 'warn' : 'ok', target: null },
          {
            label: 'Router',
            value: 'opnsense · WAN up',
            health: 'ok',
            target: { kind: 'router', id: null },
          },
          {
            label: 'DNS',
            value: drift ? '1 drift' : 'in sync',
            health: drift ? 'warn' : 'ok',
            target: { kind: 'dns', id: null },
          },
        ],
        providers: providers.map(p =>
          p.name === 'adguard' && !drift
            ? { ...p, health: 'ok', detail: 'Every rewrite matches its route' }
            : p,
        ),
        entities: rows,
      };
    },
    'route.view'({ entityId }) {
      const e = entities.find(x => x.entity.id === entityId);
      return e ? view(e) : missing('entity');
    },
    'route.plan'({ entityId, routes }) {
      const e = entities.find(x => x.entity.id === entityId);
      if (!e) return missing('entity');
      for (const r of routes) {
        const problem = invalidRoute(r.kind, r.value.trim());
        if (problem) return fail(422, 'invalid_route', problem, r.kind);
      }
      const steps = routes.flatMap(input => {
        const current = e.routes.find(r => r.kind === input.kind);
        if (current?.value === input.value.trim()) return [];
        const before = current?.value ?? null;
        const after = input.value.trim();
        const change = current ? ('change' as const) : ('add' as const);
        if (input.kind === 'lan_v4')
          return [
            {
              target: e.entity.name,
              provider: 'opnsense',
              change,
              summary: 'DHCP reservation',
              before,
              after,
            },
            {
              target: e.primary,
              provider: 'adguard',
              change,
              summary: 'Internal DNS rewrite',
              before,
              after,
            },
            {
              target: e.primary,
              provider: 'caddy',
              change,
              summary: 'Proxy upstream',
              before,
              after,
            },
          ];
        if (input.kind === 'public_fqdn')
          return [
            {
              target: after,
              provider: 'cloudflare',
              change,
              summary: 'Public A record → 203.0.113.7',
              before,
              after,
            },
            {
              target: after,
              provider: 'caddy',
              change,
              summary: 'Public site with a certificate',
              before,
              after,
            },
            {
              target: after,
              provider: 'opnsense',
              change: 'keep' as const,
              summary: 'Forward 443 → caddy is already in place',
              before: null,
              after: null,
            },
          ];
        if (input.kind === 'fqdn')
          return [
            {
              target: after,
              provider: 'adguard',
              change,
              summary: 'Internal DNS rewrite',
              before,
              after,
            },
            { target: after, provider: 'caddy', change, summary: 'Proxy site', before, after },
          ];
        return [
          { target: after, provider: 'orca', change, summary: 'Route recorded', before, after },
        ];
      });
      return plans.add(
        {
          title: `Change the routes of ${e.entity.name}`,
          risk: steps.some(s => s.provider === 'cloudflare') ? 'high' : 'medium',
          role: 'operator',
          steps,
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: 'Every provider returns to the previous values',
        },
        () => {
          for (const input of routes) {
            const current = e.routes.find(r => r.kind === input.kind);
            if (current) current.value = input.value.trim();
          }
          const lan = e.routes.find(r => r.kind === 'lan_v4')?.value ?? '';
          for (const r of e.routes)
            r.realizations = r.realizations.map(x => {
              if (x.state === 'unused') return x;
              if (r.kind === 'lan_v4' && x.provider === 'opnsense')
                return { ...x, state: 'realized', detail: `DHCP reservation → ${lan}` };
              if (x.provider === 'adguard')
                return { ...x, state: 'realized', detail: `Rewrite ${r.value} → ${lan}` };
              if (x.provider === 'caddy')
                return {
                  ...x,
                  state: 'realized',
                  detail: `${r.value} → ${lan}:${String(r.port ?? 443)}`,
                };
              return x;
            });
          e.health = 'ok';
          e.headline = `${String(e.routes.length)} routes · all realized`;
          return `${e.entity.name} routes changed on ${String(new Set(steps.map(s => s.provider)).size)} providers`;
        },
      );
    },
    'route.repair'({ entityId }) {
      const e = entities.find(x => x.entity.id === entityId);
      if (!e) return missing('entity');
      return plans.add(
        {
          title: `Repair drift for ${e.entity.name}`,
          risk: 'low',
          role: 'operator',
          steps: e.routes.flatMap(r =>
            r.realizations
              .filter(x => x.state === 'drift')
              .map(x => ({
                target: r.value,
                provider: x.provider,
                change: 'change' as const,
                summary: 'Rewrite to the route address',
                before: x.detail.split(';')[0]?.replace('Answers ', '') ?? null,
                after: e.routes.find(y => y.kind === 'lan_v4')?.value ?? null,
              })),
          ),
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: 'Restore the previous rewrite',
        },
        () => {
          repairDrift(e);
          return `Every route of ${e.entity.name} is realized`;
        },
      );
    },
    'network.interface.list'({ system }) {
      const target =
        [SYSTEMS.frigg, SYSTEMS.loki, SYSTEMS.willow].find(s => s.id === system) ?? SYSTEMS.frigg;
      const list = interfacesOf(target);
      list.interfaces = list.interfaces.map(i => ({
        ...i,
        mtu: mtu.get(`${target.id}/${i.name}`) ?? i.mtu,
      }));
      return list;
    },
    'network.interface.plan'({ system, name, mtu: value }) {
      const target = [SYSTEMS.frigg, SYSTEMS.loki, SYSTEMS.willow].find(s => s.id === system);
      if (!target) return missing('system');
      if (!Number.isInteger(value) || value < 1280 || value > 9216)
        return fail(422, 'invalid_mtu', 'MTU must be a whole number from 1280 to 9216', 'mtu');
      const gateway = target.id === SYSTEMS.loki.id && name === 'vmbr0';
      return plans.add(
        {
          title: `Set MTU ${String(value)} on ${name} on ${target.name}`,
          risk: 'high',
          role: 'admin',
          steps: [
            {
              target: `${target.name} ${name}`,
              provider: target.id === SYSTEMS.willow.id ? 'unraid' : 'proxmox',
              change: 'change',
              summary: 'Interface MTU',
              before: String(mtu.get(`${target.id}/${name}`) ?? 1500),
              after: String(value),
            },
          ],
          refusals: gateway
            ? [
                {
                  item: `${name} on loki`,
                  reason:
                    'loki runs the gateway (opnsense); its bridge changes from the console on loki',
                  mapping: null,
                },
              ]
            : [],
          confirmation: { kind: 'click' },
          rollback: `Reverts in 120 s unless ${target.name} answers on the mesh`,
        },
        () => {
          mtu.set(`${target.id}/${name}`, value);
          return `${name} on ${target.name} runs MTU ${String(value)} · ${target.name} answered on the mesh, change kept`;
        },
      );
    },
    'network.router.view'({ router }) {
      return routerOf(router ?? 'router-opnsense');
    },
    'dns.view'() {
      const drift = records.filter(r => r.drift).length;
      return {
        health: drift ? 'warn' : 'ok',
        headline: drift
          ? `${String(drift)} record differs from its route`
          : 'Every record matches its route',
        providers: providers.filter(p => p.role.endsWith('DNS')),
        records,
        blocklists: [
          { name: 'AdGuard DNS filter', rules: 52_180, enabled: true },
          { name: 'OISD small', rules: 41_022, enabled: true },
        ],
        upstreams: ['tls://dns.quad9.net', 'https://cloudflare-dns.com/dns-query'],
      };
    },
    'dns.record.plan'({ provider, name, type, value }) {
      if (!FQDN.test(name.trim()))
        return fail(
          422,
          'invalid_name',
          `${name}: a record takes a fully qualified name such as host.example.net`,
          'name',
        );
      if (!value.trim()) return fail(422, 'invalid_value', 'The record needs a value', 'value');
      const existing = records.find(
        r => r.name === name.trim() && r.type === type && r.provider === provider,
      );
      if (existing?.routeEntity)
        return fail(
          409,
          'route_owned',
          `${name} belongs to a route; change it on the route`,
          'name',
        );
      return plans.add(
        {
          title: `${existing ? 'Change' : 'Add'} ${type} ${name.trim()} on ${provider}`,
          risk: provider === 'cloudflare' ? 'high' : 'low',
          role: 'operator',
          steps: [
            {
              target: name.trim(),
              provider,
              change: existing ? 'change' : 'add',
              summary: `${type} record`,
              before: existing?.value ?? null,
              after: value.trim(),
            },
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: existing ? 'Restore the previous value' : 'Delete the record',
        },
        () => {
          if (existing) existing.value = value.trim();
          else
            records.push({
              id: `r-${String(records.length + 1)}`,
              name: name.trim(),
              type,
              value: value.trim(),
              provider,
              context:
                provider === 'cloudflare'
                  ? 'public'
                  : provider === 'tailscale'
                    ? 'tailnet'
                    : 'internal',
              routeEntity: null,
              drift: null,
            });
          return `${type} ${name.trim()} is on ${provider}`;
        },
      );
    },
    'dns.resolve'({ name }) {
      const clean = name.trim().toLowerCase();
      if (!FQDN.test(clean))
        return fail(
          422,
          'invalid_name',
          `${name}: a record takes a fully qualified name such as host.example.net`,
          'name',
        );
      const entity = entities.find(e => e.routes.some(r => r.value === clean));
      const internal = records.find(r => r.name === clean && r.context === 'internal');
      const pub = records.find(r => r.name === clean && r.context === 'public');
      const expectedLan = entity?.routes.find(r => r.kind === 'lan_v4')?.value;
      const publicRoute = entity?.routes.find(r => r.kind === 'public_fqdn' && r.value === clean);
      const internalValues = internal ? [internal.value] : [];
      const expectedInternal = expectedLan ? [expectedLan] : [];
      const state = (values: string[], expected: string[]) =>
        values.length === 0 && expected.length === 0
          ? ('nxdomain' as const)
          : values.join() === expected.join()
            ? ('match' as const)
            : ('drift' as const);
      return {
        name: clean,
        routeEntity: entity?.entity.id ?? null,
        answers: [
          {
            context: 'internal',
            resolver: 'adguard',
            values: internalValues,
            expected: expectedInternal,
            state: state(internalValues, expectedInternal),
          },
          {
            context: 'tailnet',
            resolver: 'tailscale → adguard',
            values: internalValues,
            expected: expectedInternal,
            state: state(internalValues, expectedInternal),
          },
          {
            context: 'public',
            resolver: 'cloudflare',
            values: pub ? [pub.value] : [],
            expected: publicRoute ? ['203.0.113.7'] : [],
            state: state(pub ? [pub.value] : [], publicRoute ? ['203.0.113.7'] : []),
          },
        ],
      };
    },
    'network.migration.options'() {
      return { options: migrationOptions() };
    },
    'network.migration.plan'({ family, from, to }) {
      const option = migrationOptions().find(o => o.family === family && o.from.name === from);
      const target = option?.to.find(t => t.name === to);
      if (!option || !target)
        return fail(422, 'invalid_migration', `${from} cannot migrate to ${to}`, 'to');
      const items = migrationItems(family);
      const m: MigrationView = {
        id: `mig-${family}`,
        family,
        from: option.from,
        to: target,
        headline: `${String(items.length)} items from ${option.from.product} to ${target.product}`,
        items,
        same: items.filter(i => i.status === 'same').length,
        mapped: items.filter(i => i.status === 'mapped').length,
        refused: items.filter(i => i.status === 'refused').length,
        stages: stages('review'),
        rollback: `${option.from.product} keeps its configuration until you finish; rollback restores it as the active provider`,
        rolledBack: false,
      };
      migrations.set(m.id, m);
      return m;
    },
    'network.migration.view'({ id }) {
      return migrations.get(id) ?? missing('migration');
    },
    'network.migration.stage'({ id }) {
      const m = migrations.get(id);
      if (!m) return missing('migration');
      m.stages = stages('cutover');
      m.headline = `Staged on ${m.to.name}: both active, ${m.from.name} serves every client`;
      return m;
    },
    'network.migration.cutover'({ id }) {
      const m = migrations.get(id);
      if (!m) return missing('migration');
      return plans.add(
        {
          title: `Cut over from ${m.from.name} to ${m.to.name}`,
          risk: 'high',
          role: 'admin',
          steps: [
            ...m.items
              .filter(i => i.status !== 'refused')
              .map(i => ({
                target: i.name,
                provider: m.to.name,
                change: 'add' as const,
                summary: i.status === 'mapped' ? i.note : 'Imported as is',
                before: i.source,
                after: i.target,
              })),
            {
              target: m.family === 'router' ? 'clients' : 'resolvers',
              provider: 'orca',
              change: 'change' as const,
              summary:
                m.family === 'router'
                  ? `DHCP points clients at ${m.to.name}`
                  : `adguard forwards to ${m.to.name}; tailscale split DNS follows`,
              before: m.from.name,
              after: m.to.name,
            },
          ],
          refusals: [],
          confirmation: { kind: 'click' },
          rollback: m.rollback,
        },
        () => {
          m.stages = stages('finished');
          m.headline = `${m.to.name} is active · ${m.from.name} is ready for rollback`;
          return `${m.to.name} took over from ${m.from.name}`;
        },
      );
    },
    'network.migration.rollback'({ id }) {
      const m = migrations.get(id);
      if (!m) return missing('migration');
      m.stages = stages('review');
      m.rolledBack = true;
      m.headline = `Rolled back: ${m.from.name} is active again; ${m.to.name} keeps the staged copy`;
      return m;
    },
    'plan.apply'(args) {
      return plans.apply(args);
    },
  };
}
