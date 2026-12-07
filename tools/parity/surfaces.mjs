import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { dirname } from 'node:path';
import { operationOf, requestOptions, sdkName } from './matrix.mjs';

export const CALL_TIMEOUT_MS = 60_000;
// How long after a process exits to wait for its output streams to close; a
// grandchild that inherited stdout can hold them open indefinitely.
export const EXIT_GRACE_MS = 2_000;

const firstLine = text =>
  String(text)
    .split('\n')
    .map(line => line.trim())
    .find(line => line && !line.startsWith('<jemalloc>'))
    ?.slice(0, 200) ?? '';

const parseJson = (text, surface) => {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, cause: `${surface} returned no JSON: ${firstLine(text)}` };
  }
};

const localHosts = ['localhost', '127.0.0.1', '[::1]'];

// The session is a bearer credential: it only travels over https, or plain
// http to this machine.
export function assertSafeBase(base) {
  const url = new URL(base);
  if (url.protocol === 'https:') return;
  if (url.protocol === 'http:' && localHosts.includes(url.hostname)) return;
  throw new Error(`refusing to send the session to ${url.origin}: use https, or http to localhost`);
}

// `orca <domain> <verb>` prints JSON on stdout. A call that outlives the
// timeout is killed outright (a hung CLI ignores SIGTERM), and a process that
// has exited settles after EXIT_GRACE_MS even if its streams stay open.
export function runCli(
  argv,
  { bin = 'orca', timeout = CALL_TIMEOUT_MS, grace = EXIT_GRACE_MS } = {},
) {
  return new Promise(resolve => {
    const command = `orca ${argv.join(' ')}`;
    const child = spawn(bin, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let done = false;
    const timers = [];
    const finish = outcome => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      child.stdout.destroy();
      child.stderr.destroy();
      resolve(outcome);
    };
    const outcomeOf = code => {
      if (timedOut)
        return { ok: false, cause: `cli timed out after ${timeout / 1000}s: ${command}` };
      if (code === 0) return parseJson(stdout, 'cli');
      const missing = /unrecognized subcommand|unknown command|unexpected argument/.test(stderr);
      return {
        ok: false,
        cause: missing
          ? `missing verb on cli: ${command} (${firstLine(stderr)})`
          : `cli exit ${code}: ${firstLine(stderr || stdout)}`,
      };
    };
    child.stdout.on('data', chunk => (stdout += chunk));
    child.stderr.on('data', chunk => (stderr += chunk));
    timers.push(
      setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeout),
      setTimeout(() => finish(outcomeOf(null)), timeout + grace),
    );
    child.on('error', error => finish({ ok: false, cause: `cli: ${error.message}` }));
    child.on('exit', code => timers.push(setTimeout(() => finish(outcomeOf(code)), grace)));
    child.on('close', code => finish(outcomeOf(code)));
  });
}

// An MCP server over stdio (`orca mcp-serve`): newline-delimited JSON-RPC.
export async function startMcp({
  bin = 'orca',
  args = ['mcp-serve'],
  timeout = CALL_TIMEOUT_MS,
} = {}) {
  const child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'ignore'] });
  const pending = new Map();
  let failure = null;
  let nextId = 1;
  let buffer = '';
  const failAll = reason => {
    failure ??= reason;
    for (const reply of pending.values()) reply({ error: { message: failure } });
    pending.clear();
  };
  child.on('error', error => failAll(`mcp server: ${error.message}`));
  child.stdin.on('error', error => failAll(`mcp stdin: ${error.message}`));
  const exited = new Promise(resolve =>
    child.on('close', () => {
      failAll('mcp server exited');
      resolve();
    }),
  );
  child.stdout.on('data', chunk => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      const reply = pending.get(message.id);
      pending.delete(message.id);
      reply?.(message);
    }
  });
  const send = message => {
    if (!failure) child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  };
  const request = (method, params) =>
    new Promise(resolve => {
      if (failure) return resolve({ error: { message: failure } });
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ error: { message: `timed out after ${timeout / 1000}s` } });
      }, timeout);
      pending.set(id, message => {
        clearTimeout(timer);
        resolve(message);
      });
      send({ id, method, params });
    });
  const close = async () => {
    child.stdin.end();
    child.kill('SIGKILL');
    await exited;
  };

  const init = await request('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'peacock-story-surfaces', version: '1' },
  });
  let listed = init;
  if (!init.error) {
    send({ method: 'notifications/initialized' });
    listed = await request('tools/list', {});
  }
  if (listed.error) {
    await close();
    throw new Error(`mcp ${init.error ? 'initialize' : 'tools/list'}: ${listed.error.message}`);
  }
  const tools = new Set((listed.result?.tools ?? []).map(tool => tool.name));

  return {
    tools,
    async call(verb, callArgs) {
      if (!tools.has(verb)) return { ok: false, cause: `missing verb on mcp: ${verb}` };
      const reply = await request('tools/call', { name: verb, arguments: callArgs });
      if (reply.error) return { ok: false, cause: `mcp error: ${reply.error.message}` };
      const text = (reply.result?.content ?? [])
        .filter(part => part.type === 'text')
        .map(part => part.text)
        .join('');
      if (reply.result?.isError) return { ok: false, cause: `mcp tool error: ${firstLine(text)}` };
      if (reply.result?.structuredContent !== undefined) {
        return { ok: true, data: reply.result.structuredContent };
      }
      return parseJson(text, 'mcp');
    },
    close,
  };
}

const errorText = error => {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object')
    return error.error ?? error.message ?? JSON.stringify(error);
  return String(error);
};

// The generated client (ui/packages/app/src/lib/client), authenticated with the
// CLI session as the `orca_session` cookie the browser would send. The HTTP
// method of each verb comes from the OpenAPI spec the client was generated from.
export async function startApi({ base, session, openapi, timeout = CALL_TIMEOUT_MS }) {
  assertSafeBase(base);
  register('./ts-loader.mjs', import.meta.url);
  const sdk = await import('../../ui/packages/app/src/lib/client/sdk.gen.ts');
  const { client } = await import('../../ui/packages/app/src/lib/client/client.gen.ts');
  client.setConfig({ baseUrl: base, headers: { cookie: `orca_session=${session}` } });
  return {
    async call(verb, args) {
      const operation = operationOf(openapi, verb);
      if (!operation) return { ok: false, cause: `missing in openapi: ${verb}` };
      const fn = sdk[sdkName(verb)];
      if (typeof fn !== 'function') {
        return { ok: false, cause: `missing in generated client: ${sdkName(verb)} (${verb})` };
      }
      let result;
      try {
        result = await fn({
          ...requestOptions(operation.method, args),
          signal: AbortSignal.timeout(timeout),
        });
      } catch (error) {
        return { ok: false, cause: `api: ${error.message}` };
      }
      const status = result.response?.status;
      if (result.error !== undefined) {
        const error = errorText(result.error);
        return {
          ok: false,
          cause:
            status === 401
              ? `session rejected by ${base} (401 ${error})`
              : `api ${status}: ${error}`,
        };
      }
      return { ok: true, data: result.data };
    },
  };
}

export async function startWeb() {
  const require = createRequire(new URL('../../ui/packages/app/package.json', import.meta.url));
  const { chromium } = require('playwright');
  return chromium.launch();
}

const settle = async page => {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(750);
};

// SvelteKit serves every route with 200 and renders an unknown one as its
// error page, whose only heading in the content region is the status.
const NOT_FOUND_MARKER = 'main h1';

// Opens a screen as the operator (or signed out), runs its actions and returns
// the text of the content region (`main` unless `region` names another), so
// nav and header text never satisfy a check. The screenshot is written to `shot`.
export async function visit(
  browser,
  { base, session, screen, signedOut, actions = [], region = 'main', shot },
) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (!signedOut) {
    assertSafeBase(base);
    const url = new URL(base);
    await context.addCookies([
      {
        name: 'orca_session',
        value: session,
        domain: url.hostname,
        path: '/',
        secure: url.protocol === 'https:',
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
  }
  const page = await context.newPage();
  mkdirSync(dirname(shot), { recursive: true });
  try {
    const response = await page.goto(new URL(screen, base).href, { timeout: 30_000 });
    await settle(page);
    for (const action of actions) {
      if (action.fill) {
        for (const [label, value] of Object.entries(action.fill)) {
          await page.getByLabel(label, { exact: true }).fill(value, { timeout: 10_000 });
        }
      }
      if (action.click) {
        await page
          .getByRole('button', { name: action.click, exact: true })
          .click({ timeout: 10_000 });
        await settle(page);
      }
    }
    const headings = await page.locator(NOT_FOUND_MARKER).allInnerTexts();
    const text = await page.locator(region).first().innerText({ timeout: 10_000 });
    await page.screenshot({ path: shot, fullPage: true });
    return {
      path: new URL(page.url()).pathname,
      text,
      notFound:
        (response?.status() ?? 200) === 404 || headings.some(heading => heading.trim() === '404'),
    };
  } catch (error) {
    await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
    return { error: firstLine(error.message) };
  } finally {
    await context.close();
  }
}
