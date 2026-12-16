import { READ_OPERATIONS } from './allowlist.gen';
import { PrivacyMasker } from './mask';

const ENABLED_KEY = 'orca-privacy';
const ALIAS_CHANNEL = 'orca-privacy-aliases';
const EMPTY_STATUSES = new Set([204, 205, 304]);
const NDJSON = /ndjson|jsonl|jsonlines|json-seq/;
const MUTATING_FLAGS = ['execute', 'dryRun', 'dry_run'];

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

type AliasMessage = { kind: 'hello' } | { kind: 'aliases'; entries: [string, string][] };

const channel =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(ALIAS_CHANNEL);

export const masker = new PrivacyMasker((name, alias) => {
  channel?.postMessage({ kind: 'aliases', entries: [[name, alias]] } satisfies AliasMessage);
});

if (channel) {
  channel.onmessage = (event: MessageEvent<AliasMessage>) => {
    const message = event.data;
    if (message.kind === 'hello') {
      if (enabled) channel.postMessage({ kind: 'aliases', entries: masker.aliases() });
      return;
    }
    for (const [name, alias] of message.entries) masker.adopt(name, alias);
  };
  if (isPrivacyOn()) channel.postMessage({ kind: 'hello' } satisfies AliasMessage);
}

export function isPrivacyOn(): boolean {
  return enabled;
}

export function mutationsLocked(): boolean {
  return enabled;
}

export function setPrivacy(
  on: boolean,
  reload: () => void = () => {
    location.reload();
  },
) {
  enabled = on;
  try {
    if (on) localStorage.setItem(ENABLED_KEY, 'on');
    else localStorage.removeItem(ENABLED_KEY);
  } catch {
    reload();
    return;
  }
  if (!on) masker.reset();
  reload();
}

function isReadRequest(request: Request): boolean {
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  return READ_OPERATIONS.has(`${method} ${new URL(request.url).pathname}`);
}

async function withoutMutatingFlags(request: Request): Promise<Request> {
  if (!(request.headers.get('content-type') ?? '').includes('json')) return request;
  const text = await request.clone().text();
  if (!text.trim()) return request;
  const body = JSON.parse(text) as unknown;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return request;
  const flags = MUTATING_FLAGS.filter(flag => flag in body);
  if (flags.length === 0) return request;
  const kept = Object.fromEntries(Object.entries(body).filter(([key]) => !flags.includes(key)));
  return new Request(request, { body: JSON.stringify(kept) });
}

export async function guardRequest(request: Request): Promise<Request> {
  if (!enabled) return request;
  if (!isReadRequest(request)) throw new PrivacyModeError('read-only');
  return withoutMutatingFlags(request);
}

export async function maskResponse(response: Response): Promise<Response> {
  if (!enabled || EMPTY_STATUSES.has(response.status) || response.body === null) return response;
  if (response.headers.get('content-length') === '0') return response;
  const type = (response.headers.get('content-type') ?? '').toLowerCase();
  if (type.startsWith('text/event-stream')) {
    return rebuild(response, maskEvents(response.body));
  }
  if (NDJSON.test(type)) return rebuild(response, maskLines(response.body));
  if (type.includes('json')) {
    const text = await response.text();
    if (!text.trim()) return rebuild(response, text);
    return rebuild(response, JSON.stringify(masker.mask(JSON.parse(text) as unknown)));
  }
  if (type.startsWith('text/')) {
    return rebuild(response, masker.maskText(await response.text()));
  }
  throw new PrivacyModeError('unmaskable');
}

function maskJsonLine(line: string): string {
  if (!line.trim()) return line;
  try {
    return JSON.stringify(masker.mask(JSON.parse(line) as unknown));
  } catch {
    return masker.maskText(line);
  }
}

function maskEvent(block: string): string {
  const lines = block.split('\n');
  const data = lines
    .filter(line => line === 'data' || line.startsWith('data:'))
    .map(line => line.slice(5).replace(/^ /, ''));
  const out: string[] = [];
  let dataWritten = false;
  for (const line of lines) {
    if (line === 'data' || line.startsWith('data:')) {
      if (!dataWritten)
        out.push(`data: ${maskJsonLine(data.join('\n')).replaceAll('\n', '\ndata: ')}`);
      dataWritten = true;
    } else if (line.startsWith('id:') || line.startsWith('event:')) {
      out.push(line);
    } else {
      out.push(masker.maskText(line));
    }
  }
  return out.join('\n');
}

function maskEvents(body: ReadableStream<BufferSource>): ReadableStream<Uint8Array> {
  let pending = '';
  return body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream<string, string>({
        transform(chunk, controller) {
          pending += chunk.replace(/\r\n?/g, '\n');
          const events = pending.split('\n\n');
          pending = events.pop() ?? '';
          for (const event of events) controller.enqueue(`${maskEvent(event)}\n\n`);
        },
        flush(controller) {
          if (pending) controller.enqueue(maskEvent(pending));
        },
      }),
    )
    .pipeThrough(new TextEncoderStream());
}

function maskLines(body: ReadableStream<BufferSource>): ReadableStream<Uint8Array> {
  let pending = '';
  const maskWithEnding = (line: string) =>
    line.endsWith('\r') ? `${maskJsonLine(line.slice(0, -1))}\r` : maskJsonLine(line);
  return body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream<string, string>({
        transform(chunk, controller) {
          pending += chunk;
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) controller.enqueue(`${maskWithEnding(line)}\n`);
        },
        flush(controller) {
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
