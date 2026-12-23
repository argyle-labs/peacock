import {
  accountList,
  secretsList,
  storageMountList,
  storageShareList,
  systemList,
  unitIdentityList,
} from '$lib/client/sdk.gen';
import { unwrap } from '$lib/stores/runTool';
import type { MeshInstancesOutput, SystemListResponse } from '$lib/client/types.gen';
import type { Prop, Verb } from './catalog';

function isInstances(out: SystemListResponse): out is MeshInstancesOutput {
  return 'inbound_offers' in out && 'stale' in out && !('cluster_membership' in out);
}

export type EntityKind =
  | 'system'
  | 'service'
  | 'plugin'
  | 'container'
  | 'guest'
  | 'backup'
  | 'account'
  | 'unit'
  | 'share'
  | 'mount'
  | 'secret';

export interface EntityOption {
  value: string;
  label: string;
}

export interface EntityLookup {
  label: string;
  peer: string | null;
}

interface KindDef {
  label: string;
  nouns: string[];
  subjects: string[];
  options: (() => Promise<EntityOption[]>) | null;
  lookup?: (id: string) => Promise<EntityLookup | null>;
}

export const ENTITY_KINDS: Record<EntityKind, KindDef> = {
  system: {
    label: 'System',
    nouns: ['system'],
    subjects: [],
    options: async () => {
      const out = await unwrap(systemList({ body: { instances: true } }));
      return isInstances(out) ? out.members.map(m => ({ value: m.id, label: m.label })) : [];
    },
    lookup: async id => {
      const out = await unwrap(systemList({ body: { instances: true } }));
      const member = isInstances(out) ? out.members.find(m => m.id === id) : undefined;
      if (!member) return null;
      return { label: member.label, peer: member.role === 'local' ? null : member.peer_id };
    },
  },
  service: {
    label: 'Service',
    nouns: ['service'],
    subjects: ['name', 'instance', 'service'],
    options: null,
  },
  plugin: { label: 'Plugin', nouns: ['plugin'], subjects: ['name'], options: null },
  container: {
    label: 'Container',
    nouns: ['container'],
    subjects: ['id', 'containerId'],
    options: null,
  },
  guest: { label: 'VM or LXC', nouns: ['guest', 'lxc'], subjects: ['id', 'vmid'], options: null },
  backup: { label: 'Backup', nouns: ['backup'], subjects: ['id', 'instance'], options: null },
  account: {
    label: 'Account',
    nouns: ['account'],
    subjects: [],
    options: async () => {
      const out = await unwrap(accountList({ body: { limit: 200 } }));
      return out.accounts.map(a => ({ value: a.id, label: `${a.name} · ${a.provider}` }));
    },
  },
  unit: {
    label: 'Unit',
    nouns: ['unit', 'unit.identity'],
    subjects: [],
    options: async () => {
      const out = await unwrap(unitIdentityList({ body: { limit: 200 } }));
      return (out.endpoints ?? []).map(u => ({ value: u.uuid, label: u.name }));
    },
  },
  share: {
    label: 'Share',
    nouns: ['share', 'storage.share'],
    subjects: [],
    options: async () => {
      const out = await unwrap(storageShareList({ body: { limit: 200 } }));
      return 'errors' in out ? [] : out.shares.map(s => ({ value: s.id, label: s.name }));
    },
  },
  mount: {
    label: 'Mount',
    nouns: ['storage.mount'],
    subjects: [],
    options: async () => {
      const out = await unwrap(storageMountList({ body: {} }));
      return out.map(m => ({ value: m.id, label: m.name }));
    },
  },
  secret: {
    label: 'Secret',
    nouns: ['secret', 'secrets'],
    subjects: [],
    options: async () => {
      const out = await unwrap(secretsList({ body: { limit: 200 } }));
      return out.secrets.map(s => ({ value: s.name, label: `${s.name} · ${s.backend}` }));
    },
  },
};

export function isEntityKind(value: string): value is EntityKind {
  return value in ENTITY_KINDS;
}

export function kindOf(entity: string): EntityKind | null {
  let best: { kind: EntityKind; length: number } | null = null;
  for (const [kind, def] of Object.entries(ENTITY_KINDS)) {
    for (const noun of def.nouns) {
      const matches = entity === noun || entity.startsWith(`${noun}.`);
      if (matches && (!best || noun.length > best.length) && isEntityKind(kind)) {
        best = { kind, length: noun.length };
      }
    }
  }
  return best?.kind ?? null;
}

export function subjectOf(verb: Verb, kind: EntityKind): Prop | null {
  const byRef = verb.input.find(p => p.field.kind === 'ref' && kindOf(p.field.entity) === kind);
  if (byRef) return byRef;
  if (kindOf(verb.noun) !== kind) return null;
  for (const name of ENTITY_KINDS[kind].subjects) {
    const prop = verb.input.find(p => p.name === name);
    if (prop) return prop;
  }
  return null;
}

export interface ContextVerb {
  verb: Verb;
  subject: Prop | null;
}

export function contextVerbs(verbs: Verb[], kind: EntityKind): ContextVerb[] {
  return verbs
    .map(verb => ({ verb, subject: subjectOf(verb, kind) }))
    .filter(({ verb, subject }) => subject !== null || kindOf(verb.noun) === kind);
}

const cache = new Map<EntityKind, Promise<EntityOption[]>>();

export function entityOptions(entity: string): Promise<EntityOption[]> {
  const kind = kindOf(entity);
  const load = kind ? ENTITY_KINDS[kind].options : null;
  if (!kind || !load) return Promise.resolve([]);
  let pending = cache.get(kind);
  if (!pending) {
    pending = load().catch(() => {
      cache.delete(kind);
      return [];
    });
    cache.set(kind, pending);
  }
  return pending;
}
