import { OPERATION_IDS } from './allowlist.gen';

export const MASK = '•';
export const ALIAS_MARK = '◆';

const LOCAL_SUFFIXES = new Set(['home', 'lan', 'local', 'internal', 'arpa', 'localdomain']);
const FILE_SUFFIXES = new Set([
  'json',
  'svelte',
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

const HOST_TLDS = new Set([
  'com',
  'net',
  'org',
  'edu',
  'gov',
  'mil',
  'int',
  'io',
  'dev',
  'app',
  'ai',
  'me',
  'info',
  'biz',
  'xyz',
  'cloud',
  'online',
  'site',
  'tech',
  'pro',
  'name',
  'tv',
  'fm',
  'gg',
  'sh',
]);

const COUNTRY_FILE_SUFFIXES = new Set(['sh', 'rs', 'md', 'py']);
const TOOL_KEY = /^(?:.+_)?tool(?:_name)?$/;

function isHostTld(label: string): boolean {
  return label.length === 2 || HOST_TLDS.has(label);
}

const IPV4 = /(?<![\d.])(\d{1,3})\.\d{1,3}\.\d{1,3}\.\d{1,3}(?!\d|\.\d)/g;
const IPV6 =
  /(?<![\w:])((?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?|[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){7})(?![\w:])/gi;
const FQDN = /(?<![\w.-])((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+)([a-z]{2,})(?![\w-]|\.\w)/gi;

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
  const singleLabel = labels.split('.').length === 2;
  const isHost = /(\/\/|@)[^\s/]*$/.test(text.slice(0, offset));
  const isPathPrefix = text[offset + match.length] === '/';
  if (!isHost && !isPathPrefix) {
    if (OPERATION_IDS.has(match)) return match;
    const owner = labels.split('.').at(-2)?.toLowerCase() ?? '';
    const fileLike = FILE_SUFFIXES.has(tail);
    if (fileLike && singleLabel) return match;
    if (
      fileLike &&
      !COUNTRY_FILE_SUFFIXES.has(tail) &&
      !isHostTld(owner) &&
      !LOCAL_SUFFIXES.has(owner)
    )
      return match;
  }
  return `${head}${MASK.repeat(4)}`;
}

export function maskAddresses(text: string): string {
  return text
    .replace(IPV4, (_, first: string) => `${first}.${MASK}.${MASK}.${MASK}`)
    .replace(IPV6, maskIpv6)
    .replace(FQDN, maskFqdn);
}

export interface Claim {
  alias: string;
  stamp: number;
  tab: string;
}

export type ClaimListener = (name: string, claim: Claim) => void;

const PERSON_KEY =
  /^(?:.+_)?(?:user|username|user_name|owner|requester|requested_by|approved_by|author|actor)$/;
const SYSTEM_KEY =
  /^(?:.+_)?(?:host|hostname|host_name|system|system_name|display_name|node|node_name|node_id|guest|guest_name|member|member_name|parent|parent_name|cluster|cluster_name|server|server_name|machine|machine_name|provider_instance|runs_on)$/;
const CLUSTER_KEY = /(?:^|_)cluster(?:_name)?$/;
const KIND_KEYS = ['guest_type', 'system_type', 'kind', 'type', 'os', 'platform'];
const IDENTITY_MARKERS = ['hostname', 'host_name', 'vmid', 'guest_type', 'system_type', 'peer_id'];
const IDENTIFIED_NAME_KEYS = new Set(['name', 'label']);
const UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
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
  if (CLUSTER_KEY.test(key)) return 'cluster';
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

function isName(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.length > 2 &&
    !/^[\d.]+$/.test(trimmed) &&
    !UUID.test(trimmed) &&
    !IGNORED_NAMES.has(trimmed) &&
    !Object.hasOwn(KIND_ALIASES, trimmed) &&
    maskAddresses(trimmed) === trimmed
  );
}

const FREE_TEXT_KEYS = new Set([
  'body',
  'text',
  'detail',
  'message',
  'title',
  'summary',
  'description',
  'outcome',
  'error',
  'reason',
]);

export const REDACTED = MASK.repeat(6);

const HOST_LIKE = /(?<![\w.◆-])[a-z][a-z0-9]*(?:-[a-z0-9]+)*-\d+(?![\w-])/gi;

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function precedes(a: Claim, b: Claim): boolean {
  return a.stamp < b.stamp || (a.stamp === b.stamp && a.tab < b.tab);
}

export interface InventoryEntry {
  id?: string;
  name: string;
  prefix: string;
}

function claimKey(claim: Record<string, Json>): string | null {
  const { provider_instance: instance, id, uuid } = claim;
  if (typeof instance === 'string' && typeof id === 'string') return `claim:${instance}/${id}`;
  return typeof uuid === 'string' && uuid !== '' ? `claim:${uuid}` : null;
}

export function systemInventory(json: unknown): InventoryEntry[] | null {
  if (typeof json !== 'object' || json === null || !('members' in json)) return null;
  const { members } = json;
  if (!Array.isArray(members)) return null;
  return members.flatMap((member: Json) => {
    if (!isRecord(member) || typeof member['id'] !== 'string') return [];
    if (typeof member['label'] !== 'string') return [];
    const system = member['system'];
    const facts = system !== undefined && isRecord(system) ? system : null;
    const kind = facts ? kindOf(snakeRecord(facts), 'label') : 'system';
    const claims = facts && Array.isArray(facts['claims']) ? facts['claims'] : [];
    return [
      { id: member['id'], name: member['label'], prefix: `${kind}-` },
      ...claims.flatMap((claim: Json) =>
        isRecord(claim) && typeof claim['name'] === 'string' && claimKey(claim) !== null
          ? [
              {
                id: claimKey(claim) ?? '',
                name: claim['name'],
                prefix: claim['kind'] === 'lxc' ? 'lxc-' : 'vm-',
              },
            ]
          : [],
      ),
    ];
  });
}

export function clusterInventory(json: unknown): InventoryEntry[] {
  if (typeof json !== 'object' || json === null) return [];
  const names = new Set<string>();
  if ('clusters' in json && Array.isArray(json.clusters))
    for (const entry of json.clusters as Json[])
      if (isRecord(entry) && typeof entry['name'] === 'string') names.add(entry['name']);
  if ('cluster_membership' in json) {
    const membership = json.cluster_membership as Json;
    if (isRecord(membership))
      for (const name of Object.values(membership)) if (typeof name === 'string') names.add(name);
  }
  return [...names].map(name => ({ name, prefix: 'cluster-' }));
}

interface Sighting {
  name: string;
  prefix: string;
}

function sight(sightings: Map<string, Sighting>, name: string, prefix: string) {
  if (!sightings.has(name)) sightings.set(name, { name, prefix });
}

export class PrivacyMasker {
  private readonly claimed = new Map<string, Claim>();
  private readonly holders = new Map<string, string>();
  private readonly prefixes = new Map<string, string>();
  private readonly byId = new Map<string, string>();
  private pattern: RegExp | null = null;
  private inventoryLoaded = false;

  constructor(
    private readonly tab: string = crypto.randomUUID(),
    private readonly onClaim: ClaimListener = () => undefined,
    private readonly now: () => number = Date.now,
  ) {}

  mask<T>(data: T): T {
    const sightings = new Map<string, Sighting>();
    this.collect(data as Json, sightings);
    for (const { name, prefix } of sightings.values()) {
      if (!this.claimed.has(name)) this.claimFresh(name, prefix);
    }
    return this.rewrite(data as Json) as T;
  }

  learn(entries: InventoryEntry[]): void {
    for (const { id, name, prefix } of entries) {
      const key = name.trim().toLowerCase();
      if (!isName(key)) continue;
      const previous = id === undefined ? undefined : this.byId.get(id);
      if (id !== undefined) this.byId.set(id, key);
      if (this.claimed.has(key)) continue;
      const kept = previous === undefined ? undefined : this.claimed.get(previous);
      if (previous !== undefined && kept) {
        this.release(previous);
        this.prefixes.set(key, prefix);
        this.store(key, kept);
        this.onClaim(key, kept);
      } else {
        this.claimFresh(key, prefix);
      }
    }
    this.inventoryLoaded = true;
  }

  isInventoryLoaded(): boolean {
    return this.inventoryLoaded;
  }

  maskFreeText(text: string): string {
    return this.inventoryLoaded || !/[a-z]/i.test(text) ? this.maskText(text) : REDACTED;
  }

  receive(name: string, claim: Claim): void {
    if (!claim.alias.startsWith(ALIAS_MARK)) return;
    const mine = this.claimed.get(name);
    if (mine && !precedes(claim, mine)) {
      if (mine.alias !== claim.alias || mine.tab !== claim.tab) this.onClaim(name, mine);
      return;
    }
    const holder = this.holders.get(claim.alias);
    if (holder !== undefined && holder !== name) {
      const held = this.claimed.get(holder);
      if (held && !precedes(claim, held)) {
        this.onClaim(holder, held);
        return;
      }
      this.release(holder);
      if (mine) this.holders.delete(mine.alias);
      this.store(name, claim);
      this.claimFresh(holder, this.prefixFor(holder, claim.alias));
      return;
    }
    if (mine) this.holders.delete(mine.alias);
    this.store(name, claim);
  }

  claims(): [string, Claim][] {
    return [...this.claimed];
  }

  aliases(): [string, string][] {
    return [...this.claimed].map(([name, claim]) => [name, claim.alias]);
  }

  maskText(text: string): string {
    const masked = maskAddresses(text);
    const pattern = this.namePattern();
    const named = pattern
      ? masked.replace(pattern, match => this.claimed.get(match.toLowerCase())?.alias ?? match)
      : masked;
    if (this.inventoryLoaded) return named;
    return named.replace(HOST_LIKE, match => (this.holders.has(match) ? match : `host-${MASK}`));
  }

  reset(): void {
    this.claimed.clear();
    this.holders.clear();
    this.prefixes.clear();
    this.byId.clear();
    this.pattern = null;
    this.inventoryLoaded = false;
  }

  private prefixFor(name: string, alias: string): string {
    return this.prefixes.get(name) ?? alias.replace(/\d+$/, '').replace(ALIAS_MARK, '');
  }

  private claimFresh(name: string, prefix: string): void {
    this.prefixes.set(name, prefix);
    let n = 1;
    while (this.holders.has(`${ALIAS_MARK}${prefix}${String(n)}`)) n += 1;
    const claim = {
      alias: `${ALIAS_MARK}${prefix}${String(n)}`,
      stamp: this.now(),
      tab: this.tab,
    };
    this.store(name, claim);
    this.onClaim(name, claim);
  }

  private store(name: string, claim: Claim): void {
    this.claimed.set(name, claim);
    this.holders.set(claim.alias, name);
    this.pattern = null;
  }

  private release(name: string): void {
    const claim = this.claimed.get(name);
    if (claim) this.holders.delete(claim.alias);
    this.claimed.delete(name);
    this.pattern = null;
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
        if (PERSON_KEY.test(key)) sight(sightings, name, 'user ');
        else if (SYSTEM_KEY.test(key) || (IDENTIFIED_NAME_KEYS.has(key) && identified))
          sight(sightings, name, `${kindOf(record, key)}-`);
      }
      this.collect(field, sightings);
    }
  }

  private namePattern(): RegExp | null {
    if (!this.pattern && this.claimed.size > 0) {
      const names = [...this.claimed.keys()].sort((a, b) => b.length - a.length).map(escape);
      this.pattern = new RegExp(`(?<!\\w)(?:${names.join('|')})(?!\\w)`, 'gi');
    }
    return this.pattern;
  }

  private maskKey(key: string): string {
    return this.claimed.get(key.trim().toLowerCase())?.alias ?? maskAddresses(key);
  }

  private rewrite(value: Json, key = ''): Json {
    if (typeof value === 'string') {
      if (TOOL_KEY.test(snakeKey(key)) && OPERATION_IDS.has(value)) return value;
      return FREE_TEXT_KEYS.has(snakeKey(key)) ? this.maskFreeText(value) : this.maskText(value);
    }
    if (Array.isArray(value)) return value.map(item => this.rewrite(item, key));
    if (!isRecord(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, field]) => [this.maskKey(k), this.rewrite(field, k)]),
    );
  }
}
