import type {
  ActionValues,
  AllowedAction,
  Attention,
  Fact,
  FormField,
  Health,
  Ref,
  Remediation,
  Target,
  Text,
  Uuid,
} from './plan';

export type SeamKind = 'placement' | 'network' | 'routes' | 'storage' | 'app' | 'backup';

export type Runtime = 'lxc' | 'docker' | 'vm';

export type AddressMode = 'dhcp_reservation' | 'static' | 'dhcp';

export interface PlacementSpec {
  targetId: Uuid;
  runtime: Runtime;
  version: string;
  cpu: number;
  memoryMb: number;
  diskGb: number;
  start: boolean;
}

export interface NetworkSpec {
  mode: AddressMode;
  address: string;
  vlanId: Uuid | null;
}

export interface RoutesSpec {
  fqdn: string;
  tailnet: boolean;
  tailnetName: string;
  publicFqdn: string | null;
}

export interface ServiceMountSpec {
  id: Uuid | null;
  shareId: Uuid;
  path: string;
  readOnly: boolean;
}

export interface BackupSpec {
  enabled: boolean;
  schedule: string;
  targetId: Uuid | null;
}

export interface ServiceSpec {
  id: Uuid | null;
  name: string;
  appId: Uuid;
  placement: PlacementSpec;
  network: NetworkSpec;
  routes: RoutesSpec;
  storage: ServiceMountSpec[];
  app: ActionValues;
  backup: BackupSpec;
}

export interface AppOption {
  id: Uuid;
  plugin: Ref;
  label: string;
  summary: Text;
  versions: string[];
  runtimes: Runtime[];
}

export interface TargetOption {
  system: Ref;
  runtimes: Runtime[];
  fits: boolean;
  note: Text;
}

export interface ShareOption {
  share: Ref;
  summary: Text;
}

export interface VlanOption {
  id: Uuid;
  label: string;
}

export interface ServiceDraft {
  title: Text;
  spec: ServiceSpec;
  apps: AppOption[];
  targets: TargetOption[];
  vlans: VlanOption[];
  shares: ShareOption[];
  backupTargets: Ref[];
  appFields: FormField[];
  providers: Record<SeamKind, Ref[]>;
}

export interface ServiceDraftArgs {
  serviceId: Uuid | null;
  appId: Uuid | null;
}

export interface ServicePlanArgs {
  spec: ServiceSpec;
}

export interface ServiceItem {
  id: Uuid;
  name: Text;
  summary: Text;
  health: Health | null;
  actions: AllowedAction[];
}

export interface ServiceCollection {
  id: Uuid;
  title: string;
  items: ServiceItem[];
  actions: AllowedAction[];
}

export interface ServiceSection {
  id: Uuid;
  seam: SeamKind;
  title: string;
  providers: Ref[];
  health: Health;
  facts: Fact[];
  collections: ServiceCollection[];
  remediation: Remediation | null;
  actions: AllowedAction[];
  link: Target | null;
}

export interface ServiceEvent {
  id: Uuid;
  at: number;
  title: Text;
  actor: Ref;
  auditId: Uuid;
}

export interface ServiceView {
  service: Ref;
  app: AppOption;
  host: Ref;
  health: Health;
  headline: Text;
  attention: Attention[];
  sections: ServiceSection[];
  history: ServiceEvent[];
  actions: AllowedAction[];
}

export interface ServiceIdArgs {
  serviceId: Uuid;
}

export interface ServiceRow {
  service: Ref;
  appLabel: string;
  host: Ref;
  health: Health;
  headline: Text;
}

export interface ServiceList {
  health: Health;
  headline: Text;
  attention: Attention[];
  services: ServiceRow[];
}
