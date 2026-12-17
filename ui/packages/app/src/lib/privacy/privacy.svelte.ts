import { READ_OPERATIONS } from './allowlist.gen';
import type { MeOk } from '$lib/client/types.gen';
import { isAdmin } from '$lib/nav';
import { PrivacyMasker, clusterInventory, systemInventory, type Claim } from './mask';

const ENABLED_KEY = 'orca-privacy';
const AUTO_RELOADS_KEY = 'orca-privacy-auto-reloads';
const ALIAS_CHANNEL = 'orca-privacy-aliases-v2';
const EMPTY_STATUSES = new Set([204, 205, 304]);
const NDJSON = /ndjson|jsonl|jsonlines|json-seq/;

export const READ_ONLY_MESSAGE = 'Turn off privacy mode to make changes';
export const UNMASKABLE_MESSAGE = 'Privacy mode cannot show this content';

export class PrivacyModeError extends Error {
  constructor(readonly reason: 'read-only' | 'unmaskable') {
    super(reason === 'read-only' ? READ_ONLY_MESSAGE : UNMASKABLE_MESSAGE);
    this.name = 'PrivacyModeError';
  }
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === 'on';
  } catch {
    return false;
  }
}

let enabled = $state(readEnabled());
let offPending = $state(false);
let offStuck = $state(false);

const reloadPage = () => {
  location.reload();
};

type AliasMessage =
  { kind: 'hello'; owner: string } | { kind: 'claims'; owner: string; claims: [string, Claim][] };

const channel =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(ALIAS_CHANNEL);

export const masker = new PrivacyMasker(crypto.randomUUID(), (name, claim) => {
  if (adminId !== null)
    channel?.postMessage({
      kind: 'claims',
      owner: adminId,
      claims: [[name, claim]],
    } satisfies AliasMessage);
});

if (channel) {
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (!isAliasMessage(event.data)) return;
    const message = event.data;
    if (adminId === null || message.owner !== adminId) return;
    if (message.kind === 'hello') {
      if (enabled)
        channel.postMessage({
          kind: 'claims',
          owner: adminId,
          claims: masker.claims(),
        } satisfies AliasMessage);
      return;
    }
    for (const [name, claim] of message.claims) masker.receive(name, claim);
  };
}

function isAliasMessage(data: unknown): data is AliasMessage {
  if (typeof data !== 'object' || data === null) return false;
  const message = data as Partial<Record<string, unknown>>;
  if (typeof message['owner'] !== 'string') return false;
  if (message['kind'] === 'hello') return true;
  return (
    message['kind'] === 'claims' &&
    Array.isArray(message['claims']) &&
    message['claims'].every(isClaimEntry)
  );
}

function isClaimEntry(entry: unknown): entry is [string, Claim] {
  if (!Array.isArray(entry) || entry.length !== 2) return false;
  const [name, claim] = entry as [unknown, unknown];
  if (typeof name !== 'string' || typeof claim !== 'object' || claim === null) return false;
  const fields = claim as Partial<Record<string, unknown>>;
  return (
    typeof fields['alias'] === 'string' &&
    typeof fields['stamp'] === 'number' &&
    typeof fields['tab'] === 'string'
  );
}

export function followPrivacyAcrossTabs(reload: () => void = reloadPage): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== ENABLED_KEY && event.key !== null) return;
    const on = readEnabled();
    if (on === enabled) return;
    if (on) {
      enabled = true;
      offPending = false;
    } else stayMaskedUntilReload();
    reload();
  };
  addEventListener('storage', onStorage);
  return () => {
    removeEventListener('storage', onStorage);
  };
}

export function isPrivacyOn(): boolean {
  return enabled;
}

export function canTogglePrivacy(user: MeOk | null): boolean {
  return user !== null && isAdmin(user.role);
}

export function privacyOffPending(): boolean {
  return offPending;
}

export function privacyOffStuck(): boolean {
  return offStuck;
}

function stayMaskedUntilReload() {
  offPending = true;
  forgetInventory();
}

export function enforcePrivacyFor(user: MeOk | null, reload: () => void = reloadPage): void {
  const id = user !== null && canTogglePrivacy(user) ? user.user_id : null;
  if (id !== adminId) {
    adminId = id;
    forgetInventory();
    if (enabled && id !== null)
      channel?.postMessage({ kind: 'hello', owner: id } satisfies AliasMessage);
  }
  for (const wake of adminWaiters.splice(0)) wake();
  if (enabled && id === null && !offPending) {
    const removed = removeEnabled();
    stayMaskedUntilReload();
    if (removed && claimAutoReload()) reload();
    else offStuck = true;
  }
}

export function mutationsLocked(): boolean {
  return enabled;
}

export function setPrivacy(on: boolean, reload: () => void = reloadPage) {
  if (on) {
    enabled = true;
    offPending = false;
    offStuck = false;
    resetAutoReload();
  } else stayMaskedUntilReload();
  try {
    if (on) localStorage.setItem(ENABLED_KEY, 'on');
    else localStorage.removeItem(ENABLED_KEY);
  } catch {
    reload();
    return;
  }
  reload();
}

function removeEnabled(): boolean {
  try {
    localStorage.removeItem(ENABLED_KEY);
  } catch {
    return false;
  }
  return !readEnabled();
}

function claimAutoReload(): boolean {
  try {
    if (sessionStorage.getItem(AUTO_RELOADS_KEY) !== null) return false;
    sessionStorage.setItem(AUTO_RELOADS_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

function resetAutoReload() {
  try {
    sessionStorage.removeItem(AUTO_RELOADS_KEY);
  } catch {
    return;
  }
}

export function privacyGeneration(): number {
  return generation;
}

function isReadRequest(request: Request): boolean {
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  return READ_OPERATIONS.has(`${method} ${new URL(request.url).pathname}`);
}

export function forceDryRun(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(forceDryRun);
  if (typeof value !== 'object' || value === null) return value;
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(record)) {
    if (key === 'execute') continue;
    out[key] = key === 'dryRun' || key === 'dry_run' ? true : forceDryRun(field);
  }
  if ('execute' in record && !('dryRun' in record) && !('dry_run' in record)) out['dryRun'] = true;
  return out;
}

async function withDryRun(request: Request): Promise<Request> {
  if (request.body === null) return request;
  const text = await request.clone().text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return request;
  }
  const forced = JSON.stringify(forceDryRun(body));
  return forced === JSON.stringify(body) ? request : new Request(request, { body: forced });
}

export async function guardRequest(request: Request): Promise<Request> {
  if (!enabled) return request;
  if (!isReadRequest(request)) throw new PrivacyModeError('read-only');
  return withDryRun(request);
}

const PRIME_TIMEOUT_MS = 10_000;
const PRIMED_TTL_MS = 5_000;
const PRIME_BODIES = [{ instances: true }, { snapshot: true }];

interface PrimedList {
  text: string;
  at: number;
}

let adminId: string | null = null;
let adminWaiters: (() => void)[] = [];
let generation = 0;
let primed: Promise<void> | null = null;
let primedLists: Partial<Record<string, PrimedList>> = {};

function forgetInventory() {
  generation += 1;
  primed = null;
  primedLists = {};
  masker.reset();
}

function signedInAdmin(): Promise<void> {
  if (adminId !== null) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const wake = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      adminWaiters = adminWaiters.filter(waiter => waiter !== wake);
      reject(new PrivacyModeError('unmaskable'));
    }, PRIME_TIMEOUT_MS);
    adminWaiters.push(wake);
  });
}

function takePrimed(key: string): string | undefined {
  const entry = primedLists[key];
  primedLists = Object.fromEntries(Object.entries(primedLists).filter(([k]) => k !== key));
  return entry && Date.now() - entry.at < PRIMED_TTL_MS ? entry.text : undefined;
}

function bodyKey(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text));
  } catch {
    return text;
  }
}

async function readPrimed(
  inner: typeof fetch,
  origin: string,
  body: object,
  signal: AbortSignal,
): Promise<string> {
  const response = await inner(new URL(SYSTEM_LIST, new URL(origin, location.href)).href, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    signal,
  });
  if (!response.ok) throw new PrivacyModeError('unmaskable');
  return response.text();
}

async function fetchPrimed(
  inner: typeof fetch,
  origin: string,
  body: object,
  attempt: number,
): Promise<void> {
  const abort = new AbortController();
  const timer = setTimeout(() => {
    abort.abort();
  }, PRIME_TIMEOUT_MS);
  const text = await Promise.race([
    readPrimed(inner, origin, body, abort.signal),
    new Promise<never>((_, reject) => {
      abort.signal.addEventListener('abort', () => {
        reject(new PrivacyModeError('unmaskable'));
      });
    }),
  ]).finally(() => {
    clearTimeout(timer);
  });
  if (attempt !== generation) throw new PrivacyModeError('unmaskable');
  maskJson(JSON.parse(text) as unknown, SYSTEM_LIST);
  primedLists[bodyKey(JSON.stringify(body))] = { text, at: Date.now() };
}

function primeInventory(inner: typeof fetch, origin: string): Promise<void> {
  if (primed) return primed;
  const attempt = generation;
  primed = Promise.all(PRIME_BODIES.map(body => fetchPrimed(inner, origin, body, attempt))).then(
    () => undefined,
    () => {
      if (attempt === generation) {
        primed = null;
        primedLists = {};
      }
      throw new PrivacyModeError('unmaskable');
    },
  );
  return primed;
}

async function requestBody(input: RequestInfo | URL, init?: RequestInit): Promise<string> {
  if (typeof init?.body === 'string') return init.body;
  return input instanceof Request ? input.clone().text() : '';
}

export function privacyFetch(inner: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const path = pathOf(url);
    if (!enabled || !path.startsWith('/api/v1/')) {
      const attempt = generation;
      return maskResponse(await inner(input, init), url, attempt);
    }
    await signedInAdmin();
    if (adminId === null) throw new PrivacyModeError('unmaskable');
    const attempt = generation;
    await primeInventory(inner, url);
    if (path === SYSTEM_LIST) {
      const cached = takePrimed(bodyKey(await requestBody(input, init)));
      if (cached !== undefined) {
        return maskResponse(
          new Response(cached, { headers: { 'content-type': 'application/json' } }),
          url,
          attempt,
        );
      }
    }
    const response = await inner(input, init);
    stillCurrent(attempt);
    return maskResponse(response, url, attempt);
  };
}

export function displayText(text: string): string {
  return enabled ? masker.maskFreeText(text) : text;
}

const SYSTEM_LIST = '/api/v1/system.list';

function pathOf(url: string): string {
  try {
    return new URL(url, 'http://localhost').pathname;
  } catch {
    return '';
  }
}

function maskJson(json: unknown, url: string): unknown {
  if (pathOf(url) === SYSTEM_LIST) {
    const inventory = systemInventory(json);
    const clusters = clusterInventory(json);
    if (inventory || clusters.length > 0) masker.learn([...(inventory ?? []), ...clusters]);
  }
  return masker.mask(json);
}

function stillCurrent(attempt: number) {
  if (attempt !== generation) throw new PrivacyModeError('unmaskable');
}

export async function maskResponse(
  response: Response,
  url: string,
  attempt: number,
): Promise<Response> {
  if (!enabled || EMPTY_STATUSES.has(response.status) || response.body === null) return response;
  if (response.headers.get('content-length') === '0') return response;
  const type = (response.headers.get('content-type') ?? '').toLowerCase();
  if (type.startsWith('text/event-stream')) {
    return rebuild(response, maskEvents(response.body, attempt));
  }
  if (NDJSON.test(type)) return rebuild(response, maskLines(response.body, attempt));
  if (type.includes('json')) {
    const text = await response.text();
    stillCurrent(attempt);
    if (!text.trim()) return rebuild(response, text);
    return rebuild(response, JSON.stringify(maskJson(JSON.parse(text) as unknown, url)));
  }
  if (type.startsWith('text/')) {
    const text = await response.text();
    stillCurrent(attempt);
    return rebuild(response, masker.maskFreeText(text));
  }
  throw new PrivacyModeError('unmaskable');
}

function maskJsonLine(line: string): string {
  if (!line.trim()) return line;
  try {
    return JSON.stringify(masker.mask(JSON.parse(line) as unknown));
  } catch {
    return masker.maskFreeText(line);
  }
}

function maskEvent(block: string): string {
  const lines = block.split('\n');
  const data = lines
    .filter(line => line === 'data' || line.startsWith('data:'))
    .map(line => line.slice(5).replace(/^ /, ''));
  const masked = data.length > 0 ? maskJsonLine(data.join('\n')) : '';
  const out: string[] = [];
  let dataWritten = false;
  for (const line of lines) {
    if (line === 'data' || line.startsWith('data:')) {
      if (!dataWritten) out.push(`data: ${masked.replaceAll('\n', '\ndata: ')}`);
      dataWritten = true;
    } else {
      out.push(masker.maskText(line));
    }
  }
  return out.join('\n');
}

function maskEvents(
  body: ReadableStream<BufferSource>,
  attempt: number,
): ReadableStream<Uint8Array> {
  let raw = '';
  let pending = '';
  const take = (text: string) => {
    pending += text.replace(/\r\n?/g, '\n');
  };
  return body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream<string, string>({
        transform(chunk, controller) {
          stillCurrent(attempt);
          raw += chunk;
          const cut = raw.endsWith('\r') ? raw.length - 1 : raw.length;
          take(raw.slice(0, cut));
          raw = raw.slice(cut);
          const events = pending.split('\n\n');
          pending = events.pop() ?? '';
          for (const event of events) controller.enqueue(`${maskEvent(event)}\n\n`);
        },
        flush(controller) {
          stillCurrent(attempt);
          take(raw);
          if (pending) controller.enqueue(maskEvent(pending));
        },
      }),
    )
    .pipeThrough(new TextEncoderStream());
}

function maskLines(
  body: ReadableStream<BufferSource>,
  attempt: number,
): ReadableStream<Uint8Array> {
  let pending = '';
  const maskWithEnding = (line: string) =>
    line.endsWith('\r') ? `${maskJsonLine(line.slice(0, -1))}\r` : maskJsonLine(line);
  return body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream<string, string>({
        transform(chunk, controller) {
          stillCurrent(attempt);
          pending += chunk;
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) controller.enqueue(`${maskWithEnding(line)}\n`);
        },
        flush(controller) {
          stillCurrent(attempt);
          if (pending) controller.enqueue(maskWithEnding(pending));
        },
      }),
    )
    .pipeThrough(new TextEncoderStream());
}

function rebuild(response: Response, body: BodyInit): Response {
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
