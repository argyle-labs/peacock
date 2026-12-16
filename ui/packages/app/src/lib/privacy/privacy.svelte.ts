import { PrivacyMasker, type AliasTable } from './mask';

const ENABLED_KEY = 'orca-privacy';
const ALIASES_KEY = 'orca-privacy-aliases';
const SALT_KEY = 'orca-privacy-salt';
const EMPTY_STATUSES = new Set([204, 205, 304]);
const NDJSON = /ndjson|jsonl|jsonlines|json-seq/;
const READ_VERB =
  /^\/api\/v1\/[\w.]+\.(list|detail|health|status|audit|tree|read|stat|search|diff)$/;
const SESSION_PATHS = new Set([
  '/api/auth/web/signin',
  '/api/auth/web/signout',
  '/api/auth/web/signup_status',
]);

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

function sessionSalt(): string {
  try {
    const existing = sessionStorage.getItem(SALT_KEY);
    if (existing) return existing;
  } catch {
    return '';
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  try {
    sessionStorage.setItem(SALT_KEY, salt);
  } catch {
    return salt;
  }
  return salt;
}

async function hashName(value: string): Promise<string> {
  const data = new TextEncoder().encode(`${sessionSalt()}:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export const masker = new PrivacyMasker(
  {
    load() {
      try {
        const raw = sessionStorage.getItem(ALIASES_KEY);
        return raw ? (JSON.parse(raw) as AliasTable) : null;
      } catch {
        return null;
      }
    },
    save(table) {
      try {
        sessionStorage.setItem(ALIASES_KEY, JSON.stringify(table));
      } catch {
        return;
      }
    },
  },
  hashName,
);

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
    else {
      localStorage.removeItem(ENABLED_KEY);
      sessionStorage.removeItem(ALIASES_KEY);
      sessionStorage.removeItem(SALT_KEY);
    }
  } catch {
    reload();
    return;
  }
  if (!on) masker.reset();
  reload();
}

function isReadRequest(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return true;
  const path = new URL(request.url).pathname;
  return SESSION_PATHS.has(path) || READ_VERB.test(path);
}

export function guardRequest(request: Request): Request {
  if (enabled && !isReadRequest(request)) throw new PrivacyModeError('read-only');
  return request;
}

export async function maskResponse(response: Response): Promise<Response> {
  if (!enabled || EMPTY_STATUSES.has(response.status) || response.body === null) return response;
  if (response.headers.get('content-length') === '0') return response;
  const type = (response.headers.get('content-type') ?? '').toLowerCase();
  if (type.startsWith('text/event-stream')) {
    return rebuild(response, maskLines(response.body, maskEventLine));
  }
  if (NDJSON.test(type)) return rebuild(response, maskLines(response.body, maskJsonLine));
  if (type.includes('json')) {
    const text = await response.text();
    if (!text.trim()) return rebuild(response, text);
    return rebuild(response, JSON.stringify(await masker.mask(JSON.parse(text) as unknown)));
  }
  if (type.startsWith('text/')) {
    return rebuild(response, masker.maskText(await response.text()));
  }
  throw new PrivacyModeError('unmaskable');
}

async function maskJsonLine(line: string): Promise<string> {
  if (!line.trim()) return line;
  try {
    return JSON.stringify(await masker.mask(JSON.parse(line) as unknown));
  } catch {
    return masker.maskText(line);
  }
}

async function maskEventLine(line: string): Promise<string> {
  if (!line.startsWith('data:')) return masker.maskText(line);
  const payload = line.slice(5).trimStart();
  return `data: ${await maskJsonLine(payload)}`;
}

function maskLines(
  body: ReadableStream<BufferSource>,
  maskLine: (line: string) => Promise<string>,
): ReadableStream<Uint8Array> {
  let pending = '';
  const maskWithEnding = async (line: string) =>
    line.endsWith('\r') ? `${await maskLine(line.slice(0, -1))}\r` : maskLine(line);
  return body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream<string, string>({
        async transform(chunk, controller) {
          pending += chunk;
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) controller.enqueue(`${await maskWithEnding(line)}\n`);
        },
        async flush(controller) {
          if (pending) controller.enqueue(await maskWithEnding(pending));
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
