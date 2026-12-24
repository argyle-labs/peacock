import type { Ref, RefKind, Text } from '$lib/proposed/plan';

const KEY = 'peacock.privacy';
const ALIASES = 'peacock.privacy.aliases';
const MASK = '••••••';

const storage = typeof localStorage === 'undefined' ? null : localStorage;

function readAliases(): Record<string, string> {
  const raw = storage?.getItem(ALIASES);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  } catch {
    return {};
  }
}

let on = $state(storage?.getItem(KEY) === 'on');
const aliases: Record<string, string> = readAliases();

const prefixes: Record<RefKind, string | null> = {
  system: 'node-',
  guest: 'media-',
  service: 'media-',
  person: 'user ',
  share: 'share-',
  disk: 'disk-',
  mount: 'mount-',
  replication: 'pair-',
  router: 'router-',
  provider: null,
  workload: 'workload-',
  cluster: 'cluster-',
  cloud: 'cloud-',
  device: 'device-',
  library: null,
  plugin: null,
  secret: 'secret-',
  channel: 'channel-',
  app: null,
};

export function privacyOn(): boolean {
  return on;
}

export function setPrivacy(value: boolean) {
  on = value;
  storage?.setItem(KEY, value ? 'on' : 'off');
}

export function masked(): string {
  return MASK;
}

export function addrOf(value: string): string {
  return on ? MASK : value;
}

function aliasOf(ref: Ref): string {
  const prefix = prefixes[ref.kind];
  if (prefix === null) return ref.name;
  const known = aliases[ref.id];
  if (known) return known;
  const taken = Object.values(aliases).filter(alias => alias.startsWith(prefix)).length;
  const alias = `${prefix}${String(taken + 1)}`;
  aliases[ref.id] = alias;
  storage?.setItem(ALIASES, JSON.stringify(aliases));
  return alias;
}

export function nameOf(ref: Ref): string {
  return on ? aliasOf(ref) : ref.name;
}

export function plain(text: Text): string {
  return text
    .map(segment =>
      'text' in segment
        ? segment.text
        : 'ref' in segment
          ? nameOf(segment.ref)
          : addrOf(segment.addr),
    )
    .join('');
}
