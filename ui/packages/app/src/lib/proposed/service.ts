import type {
  AllowedAction,
  DeclaredSource,
  Attention,
  Fact,
  Health,
  Ref,
  Remediation,
  Status,
  Target,
  Text,
  Uuid,
} from './plan';

export type SeamKind =
  'placement' | 'network' | 'routes' | 'storage' | 'account' | 'library' | 'settings' | 'backup';

export interface ServiceItem {
  id: Uuid;
  name: Text;
  summary: Text;
  status: Status | null;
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
  link: { label: string; target: Target } | null;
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
  subtitle: Text;
  source: DeclaredSource;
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
  summary: Text;
  health: Health;
  headline: Text;
}

export interface ServiceList {
  health: Health;
  headline: Text;
  attention: Attention[];
  services: ServiceRow[];
  actions: AllowedAction[];
}
