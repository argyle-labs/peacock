import type { Route } from '$lib/client/types.gen';
import type { AllowedAction, Attention, Health, Ref, Remediation, Text, Tile, Uuid } from './plan';

export type RealizationContext = 'internal_dns' | 'public_dns' | 'tailnet_dns' | 'proxy' | 'router';

export type RealizationState = 'realized' | 'drift' | 'pending' | 'failed' | 'unused';

export interface Realization {
  id: Uuid;
  context: RealizationContext;
  provider: Ref | null;
  state: RealizationState;
  detail: Text;
}

export interface RouteRow extends Route {
  id: Uuid;
  realizations: Realization[];
}

export interface RouteInput extends Route {
  id: Uuid | null;
}

export interface ContextColumn {
  context: RealizationContext;
  label: string;
}

export interface RouteKindOption {
  kind: Route['kind'];
  label: string;
  defaults: RouteInput;
}

export interface EntityRoutes {
  entity: Ref;
  kindLabel: string;
  parent: Ref | null;
  health: Health;
  headline: Text;
  attention: Attention[];
  contexts: ContextColumn[];
  routes: RouteRow[];
  routeKinds: RouteKindOption[];
  actions: AllowedAction[];
}

export interface ProviderHealth {
  id: Uuid;
  provider: Ref;
  role: string;
  host: Ref;
  health: Health;
  detail: Text;
  actions: AllowedAction[];
}

export interface RouteIndexRow {
  entity: Ref;
  kindLabel: string;
  parent: Ref | null;
  health: Health;
  headline: Text;
  primary: string;
  routes: number;
}

export interface RouteIndex {
  health: Health;
  headline: Text;
  tiles: Tile[];
  attention: Attention[];
  providers: ProviderHealth[];
  entities: RouteIndexRow[];
}

export interface EntityArgs {
  entityId: Uuid;
}

export interface RoutePlanArgs {
  entityId: Uuid;
  routes: RouteInput[];
}

export type InterfaceKind = 'ethernet' | 'bridge' | 'vlan' | 'bond' | 'wireguard' | 'tailscale';

export type InterfaceState = 'up' | 'down' | 'no_carrier';

export interface InterfaceAddress {
  id: Uuid;
  family: 'v4' | 'v6';
  cidr: string;
}

export interface InterfaceMember {
  id: Uuid;
  name: string;
}

export interface InterfaceView {
  id: Uuid;
  name: string;
  kind: InterfaceKind;
  kindLabel: string;
  state: InterfaceState;
  health: Health;
  summary: Text;
  mac: string | null;
  addresses: InterfaceAddress[];
  members: InterfaceMember[];
  carries: string[];
  actions: AllowedAction[];
  remediation: Remediation | null;
}

export interface InterfaceList {
  system: Ref;
  systems: Ref[];
  manager: string;
  health: Health;
  headline: Text;
  attention: Attention[];
  interfaces: InterfaceView[];
  actions: AllowedAction[];
}

export interface SystemArgs {
  systemId: Uuid | null;
}

export type RouterProduct = 'opnsense' | 'openwrt' | 'mikrotik' | 'unifi';

export type RouterFeature =
  | 'wans'
  | 'gateways'
  | 'vlans'
  | 'dhcp'
  | 'reservations'
  | 'forwards'
  | 'firewall'
  | 'aliases'
  | 'vpn';

export interface RouterCapability {
  id: Uuid;
  feature: RouterFeature;
  label: string;
  supported: boolean;
  detail: Text;
}

export interface RouterRef extends Ref {
  product: RouterProduct;
  productLabel: string;
}

export interface RouterItem {
  id: Uuid;
  name: Text;
  summary: Text;
  health: Health | null;
  owner: Ref | null;
  actions: AllowedAction[];
}

export interface RouterSection {
  id: Uuid;
  feature: RouterFeature;
  title: string;
  note: Text | null;
  items: RouterItem[];
  actions: AllowedAction[];
}

export interface RouterView {
  router: RouterRef;
  host: Ref;
  routers: RouterRef[];
  health: Health;
  headline: Text;
  tiles: Tile[];
  attention: Attention[];
  capabilities: RouterCapability[];
  sections: RouterSection[];
}

export interface RouterArgs {
  routerId: Uuid | null;
}

export type DnsContext = 'internal' | 'public' | 'tailnet';

export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'SRV';

export interface DnsRecord {
  id: Uuid;
  name: string;
  type: DnsRecordType;
  value: string;
  provider: Ref;
  context: DnsContext;
  contextLabel: string;
  owner: Ref | null;
  drift: Text | null;
  actions: AllowedAction[];
}

export interface DnsListItem {
  id: Uuid;
  name: Text;
  summary: Text;
  enabled: boolean;
  actions: AllowedAction[];
}

export interface DnsView {
  health: Health;
  headline: Text;
  attention: Attention[];
  providers: ProviderHealth[];
  records: DnsRecord[];
  recordNote: Text;
  blocklists: DnsListItem[];
  upstreams: DnsListItem[];
  actions: AllowedAction[];
  blocklistActions: AllowedAction[];
  upstreamActions: AllowedAction[];
}

export interface ResolveArgs {
  name: string;
}

export type AnswerState = 'match' | 'drift' | 'nxdomain';

export interface ResolutionAnswer {
  id: Uuid;
  context: DnsContext;
  contextLabel: string;
  resolver: Text;
  values: string[];
  expected: string[];
  state: AnswerState;
  note: Text | null;
}

export interface Resolution {
  name: string;
  owner: Ref | null;
  answers: ResolutionAnswer[];
  remediation: Remediation | null;
}

export type MigrationFamily = 'router' | 'internal_dns';

export interface MigrationOption {
  id: Uuid;
  family: MigrationFamily;
  label: string;
  from: Ref;
  fromProduct: string;
  to: { provider: Ref; product: string }[];
  kinds: string[];
}

export type MigrationItemStatus = 'same' | 'mapped' | 'stays_on_source';

export interface MigrationItem {
  id: Uuid;
  kindLabel: string;
  name: Text;
  source: Text;
  target: Text | null;
  status: MigrationItemStatus;
  note: Text | null;
}

export type StageState = 'done' | 'current' | 'next';

export interface MigrationStage {
  id: Uuid;
  title: string;
  state: StageState;
  detail: Text;
}

export interface MigrationSummary {
  id: Uuid;
  title: Text;
  headline: Text;
  health: Health;
}

export interface MigrationOptions {
  options: MigrationOption[];
  active: MigrationSummary[];
}

export interface MigrationView {
  id: Uuid;
  family: MigrationFamily;
  title: Text;
  from: Ref;
  to: Ref;
  health: Health;
  headline: Text;
  attention: Attention[];
  counts: Text;
  items: MigrationItem[];
  stages: MigrationStage[];
  rollback: Text;
  actions: AllowedAction[];
}

export interface MigrationPlanArgs {
  optionId: Uuid;
  toId: Uuid;
}

export interface MigrationIdArgs {
  migrationId: Uuid;
}
