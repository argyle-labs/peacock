import type { Health, Ref, Tile } from './plan';

export type RouteKind =
  'fqdn' | 'public_fqdn' | 'lan_v4' | 'lan_v6' | 'tailscale_fqdn' | 'tailscale_v4' | 'tailscale_v6';

export type RealizationContext = 'internal_dns' | 'public_dns' | 'tailnet_dns' | 'proxy' | 'router';

export type RealizationState = 'realized' | 'drift' | 'pending' | 'failed' | 'unused';

export interface Realization {
  context: RealizationContext;
  provider: string;
  state: RealizationState;
  detail: string;
}

export interface RouteRow {
  id: string;
  kind: RouteKind;
  value: string;
  port: number | null;
  source: string;
  register: boolean;
  realizations: Realization[];
}

export type EntityKind = 'system' | 'service' | 'container' | 'vm' | 'lxc' | 'share';

export interface Entity {
  id: string;
  name: string;
  kind: EntityKind;
}

export interface EntityRoutes {
  entity: Entity;
  parent: Ref | null;
  health: Health;
  headline: string;
  routes: RouteRow[];
}

export interface ProviderHealth {
  name: string;
  role: string;
  system: Ref;
  health: Health;
  detail: string;
}

export interface RouteIndexRow {
  entity: Entity;
  parent: Ref | null;
  health: Health;
  headline: string;
  primary: string;
  routes: number;
}

export interface RouteIndex {
  health: Health;
  headline: string;
  tiles: Tile[];
  providers: ProviderHealth[];
  entities: RouteIndexRow[];
}

export interface EntityArgs {
  entityId: string;
}

export interface RouteInput {
  kind: RouteKind;
  value: string;
  port: number | null;
  register: boolean;
}

export interface RoutePlanArgs {
  entityId: string;
  routes: RouteInput[];
}

export type InterfaceKind = 'ethernet' | 'bridge' | 'vlan' | 'bond' | 'wireguard' | 'tailscale';

export interface InterfaceAddress {
  family: 'v4' | 'v6';
  cidr: string;
}

export interface InterfaceView {
  name: string;
  kind: InterfaceKind;
  state: 'up' | 'down' | 'no_carrier';
  speedMbps: number | null;
  mtu: number;
  mac: string | null;
  addresses: InterfaceAddress[];
  members: string[];
  vlanId: number | null;
  carries: RouteKind[];
}

export interface InterfaceList {
  system: Ref;
  systems: Ref[];
  manager: string;
  health: Health;
  headline: string;
  editable: boolean;
  interfaces: InterfaceView[];
}

export interface SystemArgs {
  system: string | null;
}

export interface InterfacePlanArgs {
  system: string;
  name: string;
  mtu: number;
}

export type RouterProduct = 'opnsense' | 'openwrt' | 'mikrotik' | 'unifi';

export type RouterFeature =
  'vlans' | 'dhcp' | 'reservations' | 'forwards' | 'firewall' | 'aliases' | 'gateways' | 'vpn';

export interface RouterCapability {
  feature: RouterFeature;
  label: string;
  supported: boolean;
  detail: string;
}

export interface RouterRef {
  id: string;
  name: string;
  product: RouterProduct;
}

export interface Wan {
  name: string;
  health: Health;
  latencyMs: number | null;
  lossPct: number;
  address: string;
}

export interface Vlan {
  id: number;
  name: string;
  subnet: string;
  dhcp: boolean;
}

export interface Reservation {
  name: string;
  mac: string;
  address: string;
  routeEntity: string | null;
}

export interface Forward {
  name: string;
  protocol: 'tcp' | 'udp';
  external: string;
  internal: string;
  routeEntity: string | null;
}

export interface FirewallRule {
  name: string;
  action: 'pass' | 'block';
  source: string;
  destination: string;
}

export interface Vpn {
  name: string;
  kind: string;
  health: Health;
  detail: string;
}

export interface RouterView {
  router: RouterRef;
  system: Ref;
  routers: RouterRef[];
  health: Health;
  headline: string;
  tiles: Tile[];
  capabilities: RouterCapability[];
  wans: Wan[];
  vlans: Vlan[];
  leases: number;
  reservations: Reservation[];
  forwards: Forward[];
  rules: FirewallRule[];
  vpns: Vpn[];
}

export interface RouterArgs {
  router: string | null;
}

export type DnsContext = 'internal' | 'public' | 'tailnet';

export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'SRV';

export interface DnsRecord {
  id: string;
  name: string;
  type: DnsRecordType;
  value: string;
  provider: string;
  context: DnsContext;
  routeEntity: string | null;
  drift: string | null;
}

export interface Blocklist {
  name: string;
  rules: number;
  enabled: boolean;
}

export interface DnsView {
  health: Health;
  headline: string;
  providers: ProviderHealth[];
  records: DnsRecord[];
  blocklists: Blocklist[];
  upstreams: string[];
}

export interface DnsRecordPlanArgs {
  provider: string;
  name: string;
  type: DnsRecordType;
  value: string;
}

export interface ResolveArgs {
  name: string;
}

export interface ResolutionAnswer {
  context: DnsContext;
  resolver: string;
  values: string[];
  expected: string[];
  state: 'match' | 'drift' | 'nxdomain';
}

export interface Resolution {
  name: string;
  routeEntity: string | null;
  answers: ResolutionAnswer[];
}

export type MigrationFamily = 'router' | 'internal_dns';

export type MigrationItemKind =
  | 'dhcp_reservation'
  | 'static_route'
  | 'port_forward'
  | 'firewall_rule'
  | 'vlan'
  | 'dns_rewrite'
  | 'blocklist';

export interface MigrationProvider {
  name: string;
  product: string;
}

export interface MigrationOption {
  family: MigrationFamily;
  label: string;
  from: MigrationProvider;
  to: MigrationProvider[];
  kinds: MigrationItemKind[];
}

export interface MigrationItem {
  id: string;
  kind: MigrationItemKind;
  name: string;
  source: string;
  target: string | null;
  status: 'same' | 'mapped' | 'refused';
  note: string;
}

export type StageState = 'done' | 'current' | 'next';

export interface MigrationStage {
  id: 'export' | 'review' | 'stage' | 'cutover';
  title: string;
  state: StageState;
  detail: string;
}

export interface MigrationView {
  id: string;
  family: MigrationFamily;
  from: MigrationProvider;
  to: MigrationProvider;
  headline: string;
  items: MigrationItem[];
  same: number;
  mapped: number;
  refused: number;
  stages: MigrationStage[];
  rollback: string;
  rolledBack: boolean;
}

export interface MigrationOptions {
  options: MigrationOption[];
}

export interface MigrationPlanArgs {
  family: MigrationFamily;
  from: string;
  to: string;
}

export interface MigrationIdArgs {
  id: string;
}
