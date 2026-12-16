export const MASK = '•';

const LOCAL_SUFFIXES = new Set(['home', 'lan', 'local', 'internal', 'arpa', 'localdomain']);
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

function maskFqdn(
  match: string,
  labels: string,
  suffix: string,
  offset: number,
  text: string,
): string {
  const tail = suffix.toLowerCase();
  const head = `${MASK.repeat(4)}.`;
  if (LOCAL_SUFFIXES.has(tail)) return `${head}${suffix}`;
  const isUrlHost = text.slice(0, offset).endsWith('//');
  const isPathPrefix = text[offset + match.length] === '/';
  if (!isUrlHost && (FILE_SUFFIXES.has(tail) || isPathPrefix)) return match;
  return `${head}${MASK.repeat(4)}`;
}

export function maskAddresses(text: string): string {
  return text
    .replace(IPV4, (_, first: string) => `${first}.${MASK}.${MASK}.${MASK}`)
    .replace(IPV6, maskIpv6)
    .replace(FQDN, maskFqdn);
}

export type AliasListener = (name: string, alias: string) => void;

const PERSON_KEYS = new Set([
  'username',
  'user',
  'user_name',
  'owner',
  'requested_by',
  'requester',
  'approved_by',
]);
const SYSTEM_KEYS = new Set([
  'hostname',
  'host',
  'system',
  'system_name',
  'display_name',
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
const IDENTITY_MARKERS = ['hostname', 'vmid', 'guest_type', 'system_type', 'peer_id'];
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
  'default',
  'all',
  'any',
  'true',
  'false',
  'null',
  'n/a',
  'admin',
  'root',
  'user',
  'host',
  'node',
  'guest',
]);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function isRecord(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function snakeKey(key: string): string {
  return key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
}

function snakeRecord(record: Record<string, Json>): Record<string, Json> {
  return Object.fromEntries(Object.entries(record).map(([key, field]) => [snakeKey(key), field]));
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
  const snake = snakeKey(key);
  return VERBATIM_KEYS.has(snake) || snake.endsWith('_id');
}

function isName(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.length > 1 &&
    !/^[\d.]+$/.test(trimmed) &&
    !IGNORED_NAMES.has(trimmed) &&
    !Object.hasOwn(KIND_ALIASES, trimmed) &&
    maskAddresses(trimmed) === trimmed
  );
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface Sighting {
  name: string;
  prefix: string;
}

function sight(sightings: Map<string, Sighting>, key: string, name: string, prefix: string) {
  if (!sightings.has(key)) sightings.set(key, { name, prefix });
}

export class PrivacyMasker {
  private readonly known = new Map<string, string>();
  private pattern: RegExp | null = null;

  constructor(private readonly onAlias: AliasListener = () => undefined) {}

  mask<T>(data: T): T {
    const sightings = new Map<string, Sighting>();
    this.collect(data as Json, sightings);
    for (const { name, prefix } of sightings.values()) {
      if (this.known.has(name)) continue;
      const alias = this.nextAlias(prefix);
      this.remember(name, alias);
      this.onAlias(name, alias);
    }
    return this.rewrite(data as Json) as T;
  }

  adopt(name: string, alias: string): void {
    if (this.known.has(name) || this.taken().has(alias)) return;
    this.remember(name, alias);
  }

  aliases(): [string, string][] {
    return [...this.known];
  }

  maskText(text: string): string {
    const masked = maskAddresses(text);
    const pattern = this.namePattern();
    if (!pattern) return masked;
    return masked.replace(pattern, match => this.known.get(match.toLowerCase()) ?? match);
  }

  reset(): void {
    this.known.clear();
    this.pattern = null;
  }

  private remember(name: string, alias: string): void {
    this.known.set(name, alias);
    this.pattern = null;
  }

  private taken(): Set<string> {
    return new Set(this.known.values());
  }

  private nextAlias(prefix: string): string {
    const taken = this.taken();
    let n = 1;
    while (taken.has(`${prefix}${String(n)}`)) n += 1;
    return `${prefix}${String(n)}`;
  }

  private collect(value: Json, sightings: Map<string, Sighting>): void {
    if (Array.isArray(value)) {
      for (const item of value) this.collect(item, sightings);
      return;
    }
    if (!isRecord(value)) return;
    const record = snakeRecord(value);
    const identified = IDENTITY_MARKERS.some(k => k in record);
    for (const [key, field] of Object.entries(record)) {
      if (typeof field === 'string' && isName(field)) {
        const name = field.trim().toLowerCase();
        if (PERSON_KEYS.has(key)) sight(sightings, `person:${name}`, name, 'user ');
        else if (SYSTEM_KEYS.has(key) || (IDENTIFIED_NAME_KEYS.has(key) && identified))
          sight(sightings, `name:${name}`, name, `${kindOf(record, key)}-`);
      }
      this.collect(field, sightings);
    }
  }

  private namePattern(): RegExp | null {
    if (!this.pattern && this.known.size > 0) {
      const names = [...this.known.keys()].sort((a, b) => b.length - a.length).map(escape);
      this.pattern = new RegExp(`(?<![\\w-])(?:${names.join('|')})(?![\\w-])`, 'gi');
    }
    return this.pattern;
  }

  private rewrite(value: Json): Json {
    if (typeof value === 'string') return this.maskText(value);
    if (Array.isArray(value)) return value.map(item => this.rewrite(item));
    if (!isRecord(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        key,
        isVerbatim(key) ? field : this.rewrite(field),
      ]),
    );
  }
}
