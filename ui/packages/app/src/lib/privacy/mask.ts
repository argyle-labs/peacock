export const MASK = '•';

const LOCAL_SUFFIXES = new Set(['home', 'lan', 'local', 'internal', 'arpa', 'localdomain', 'ts']);
const FILE_SUFFIXES = new Set([
  'json',
  'yml',
  'yaml',
  'toml',
  'txt',
  'md',
  'svg',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'log',
  'conf',
  'cfg',
  'ini',
  'sh',
  'rs',
  'ts',
  'js',
  'mjs',
  'py',
  'html',
  'css',
  'mkv',
  'mp4',
  'mp3',
  'flac',
  'epub',
  'pdf',
  'zip',
  'gz',
  'tar',
  'sock',
  'db',
  'sqlite',
  'service',
  'socket',
  'timer',
]);

const IPV4 = /(?<![\w.])(\d{1,3})\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\w.]*\w)/g;
const IPV6 =
  /(?<![\w:])((?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?|[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){7})(?![\w:])/gi;
const FQDN = /(?<![\w.@-])((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+)([a-z]{2,})(?![\w-]|\.\w)/gi;

function maskIpv6(address: string): string {
  if (!/[0-9a-f]/i.test(address)) return address;
  const head = address.split(':')[0] ?? '';
  return head === '' ? `::${MASK}` : `${head}::${MASK}`;
}

function maskFqdn(match: string, labels: string, suffix: string): string {
  const tail = suffix.toLowerCase();
  if (FILE_SUFFIXES.has(tail) && labels.split('.').length === 2) return match;
  const head = `${MASK.repeat(4)}.`;
  return LOCAL_SUFFIXES.has(tail) ? `${head}${suffix}` : `${head}${MASK.repeat(4)}`;
}

export function maskAddresses(text: string): string {
  return text
    .replace(IPV4, (_, first: string) => `${first}.${MASK}.${MASK}.${MASK}`)
    .replace(IPV6, maskIpv6)
    .replace(FQDN, maskFqdn);
}

export interface AliasStore {
  load(): AliasTable | null;
  save(table: AliasTable): void;
}

export interface AliasTable {
  names: Record<string, string>;
  people: Record<string, string>;
}

const PERSON_KEYS = new Set([
  'username',
  'user',
  'user_name',
  'owner',
  'requested_by',
  'requester',
  'approved_by',
  'display_name',
]);
const SYSTEM_KEYS = new Set([
  'hostname',
  'host',
  'system',
  'system_name',
  'node',
  'node_name',
  'guest',
  'guest_name',
  'member',
  'member_name',
  'parent',
  'parent_name',
  'cluster',
  'cluster_name',
]);
const KIND_KEYS = ['guest_type', 'system_type', 'kind', 'type', 'os', 'platform'];
const IDENTITY_MARKERS = ['hostname', 'vmid', 'guest_type', 'system_type', 'os', 'peer_id'];
const IDENTIFIED_NAME_KEYS = new Set(['name', 'label']);
const KIND_ALIASES: Record<string, string> = {
  'proxmox-ve': 'node',
  proxmox: 'node',
  pve: 'node',
  unraid: 'storage',
  truenas: 'storage',
  storage: 'storage',
  nas: 'storage',
  lxc: 'lxc',
  qemu: 'vm',
  vm: 'vm',
  switch: 'switch',
  mikrotik: 'switch',
  router: 'router',
  cluster: 'cluster',
  macos: 'workstation',
  darwin: 'workstation',
  workstation: 'workstation',
  docker: 'docker',
};
const VERBATIM_KEYS = new Set([
  'role',
  'status',
  'state',
  'kind',
  'type',
  'guest_type',
  'system_type',
  'os',
  'platform',
  'id',
  'uuid',
  'version',
]);
const IGNORED_NAMES = new Set([
  'local',
  'localhost',
  'self',
  'none',
  'unknown',
  'remote',
  'system',
]);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function isRecord(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function kindOf(record: Record<string, Json>, key: string): string {
  if (key === 'cluster' || key === 'cluster_name') return 'cluster';
  if ('vmid' in record && !('guest_type' in record)) return 'guest';
  for (const k of KIND_KEYS) {
    const v = record[k];
    if (typeof v === 'string') {
      const alias = KIND_ALIASES[v.toLowerCase()];
      if (alias) return alias;
    }
  }
  return 'system';
}

function isVerbatim(key: string): boolean {
  return VERBATIM_KEYS.has(key) || key.endsWith('_id');
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class PrivacyMasker {
  private table: AliasTable;
  private pattern: RegExp | null = null;

  constructor(private readonly store: AliasStore) {
    this.table = store.load() ?? { names: {}, people: {} };
  }

  aliasFor(name: string, kind: string): string {
    const key = name.toLowerCase();
    const existing = this.table.names[key];
    if (existing) return existing;
    const prefix = `${kind}-`;
    const used = Object.values(this.table.names).filter(a => a.startsWith(prefix)).length;
    const alias = `${prefix}${String(used + 1)}`;
    this.table.names[key] = alias;
    this.pattern = null;
    return alias;
  }

  personFor(name: string): string {
    const key = name.toLowerCase();
    const existing = this.table.people[key];
    if (existing) return existing;
    const alias = `user ${String(Object.keys(this.table.people).length + 1)}`;
    this.table.people[key] = alias;
    this.pattern = null;
    return alias;
  }

  mask<T>(data: T): T {
    const before = JSON.stringify(this.table);
    this.collect(data as Json);
    if (JSON.stringify(this.table) !== before) this.store.save(this.table);
    return this.rewrite(data as Json) as T;
  }

  maskText(text: string): string {
    const replacements = this.replacements();
    const masked = maskAddresses(text);
    if (!this.pattern) return masked;
    return masked.replace(this.pattern, match => replacements.get(match.toLowerCase()) ?? match);
  }

  private collect(value: Json): void {
    if (Array.isArray(value)) {
      for (const item of value) this.collect(item);
      return;
    }
    if (!isRecord(value)) return;
    const identified = IDENTITY_MARKERS.some(k => k in value);
    for (const [key, field] of Object.entries(value)) {
      if (typeof field === 'string' && this.isName(field)) {
        if (PERSON_KEYS.has(key)) this.personFor(field);
        else if (SYSTEM_KEYS.has(key) || (IDENTIFIED_NAME_KEYS.has(key) && identified))
          this.aliasFor(field, kindOf(value, key));
      }
      this.collect(field);
    }
  }

  private isName(value: string): boolean {
    const trimmed = value.trim();
    return (
      trimmed.length > 1 &&
      !IGNORED_NAMES.has(trimmed.toLowerCase()) &&
      maskAddresses(trimmed) === trimmed
    );
  }

  private replacements(): Map<string, string> {
    const map = new Map<string, string>([
      ...Object.entries(this.table.names),
      ...Object.entries(this.table.people),
    ]);
    if (!this.pattern && map.size > 0) {
      const names = [...map.keys()].sort((a, b) => b.length - a.length).map(escape);
      this.pattern = new RegExp(`(?<![\\w-])(?:${names.join('|')})(?![\\w-])`, 'gi');
    }
    return map;
  }

  private rewrite(value: Json): Json {
    if (typeof value === 'string') return this.maskText(value);
    if (Array.isArray(value)) return value.map(item => this.rewrite(item));
    if (!isRecord(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        this.maskText(key),
        isVerbatim(key) ? field : this.rewrite(field),
      ]),
    );
  }
}
