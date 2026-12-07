import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { dirname } from 'node:path';
import { sdkName } from './matrix.mjs';

export const CALL_TIMEOUT_MS = 60_000;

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

// `orca <domain> <verb>` prints JSON on stdout. A call that outlives the
// timeout is killed outright: a hung CLI ignores SIGTERM.
export function runCli(argv, { bin = 'orca', timeout = CALL_TIMEOUT_MS } = {}) {
  return new Promise(resolve => {
    const child = spawn(bin, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => (stdout += chunk));
    child.stderr.on('data', chunk => (stderr += chunk));
    const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('error', error => {
      clearTimeout(timer);
      resolve({ ok: false, cause: `cli: ${error.message}` });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const command = `orca ${argv.join(' ')}`;
      if (signal === 'SIGKILL') {
        resolve({ ok: false, cause: `cli timed out after ${timeout / 1000}s: ${command}` });
      } else if (code !== 0) {
        const missing = /unrecognized subcommand|unknown command|unexpected argument/.test(stderr);
        resolve({
          ok: false,
          cause: missing
            ? `missing verb on cli: ${command} (${firstLine(stderr)})`
            : `cli exit ${code}: ${firstLine(stderr || stdout)}`,
        });
      } else {
        resolve(parseJson(stdout, 'cli'));
      }
    });
  });
}

// `orca mcp-serve` over stdio: newline-delimited JSON-RPC.
export async function startMcp({ bin = 'orca', timeout = CALL_TIMEOUT_MS } = {}) {
  const child = spawn(bin, ['mcp-serve'], { stdio: ['pipe', 'pipe', 'ignore'] });
  const pending = new Map();
  let nextId = 1;
  let buffer = '';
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
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    }
  });
  const exited = new Promise(resolve => child.on('close', resolve));
  const request = (method, params) =>
    new Promise(resolve => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ error: { message: `timed out after ${timeout / 1000}s` } });
      }, timeout);
      pending.set(id, message => {
        clearTimeout(timer);
        resolve(message);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  const init = await request('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'peacock-parity', version: '1' },
  });
  if (init.error) throw new Error(`mcp initialize: ${init.error.message}`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const listed = await request('tools/list', {});
  const tools = new Set((listed.result?.tools ?? []).map(tool => tool.name));

  return {
    tools,
    async call(verb, args) {
      if (!tools.has(verb)) return { ok: false, cause: `missing verb on mcp: ${verb}` };
      const reply = await request('tools/call', { name: verb, arguments: args });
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
    async close() {
      child.stdin.end();
      child.kill('SIGKILL');
      await exited;
    },
  };
}

const errorText = error => {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object')
    return error.error ?? error.message ?? JSON.stringify(error);
  return String(error);
};

// The generated client (ui/packages/app/src/lib/client), authenticated with the
// CLI session as the `orca_session` cookie the browser would send.
export async function startApi({ base, session, timeout = CALL_TIMEOUT_MS }) {
  register('./ts-loader.mjs', import.meta.url);
  const sdk = await import('../../ui/packages/app/src/lib/client/sdk.gen.ts');
  const { client } = await import('../../ui/packages/app/src/lib/client/client.gen.ts');
  client.setConfig({ baseUrl: base, headers: { cookie: `orca_session=${session}` } });
  return {
    async call(verb, args) {
      const name = sdkName(verb);
      const fn = sdk[name];
      if (typeof fn !== 'function') {
        return { ok: false, cause: `missing in generated client: ${name} (${verb})` };
      }
      const isGet = /\.get\(/.test(fn.toString());
      const options = { signal: AbortSignal.timeout(timeout) };
      if (!isGet) options.body = args;
      if (!isGet && args.dryRun !== undefined) options.query = { dryRun: args.dryRun };
      let result;
      try {
        result = await fn(options);
      } catch (error) {
        return { ok: false, cause: `api: ${error.message}` };
      }
      const status = result.response?.status;
      if (result.error !== undefined) {
        const error = errorText(result.error);
        const cause =
          status === 401 ? `session rejected by ${base} (401 ${error})` : `api ${status}: ${error}`;
        return { ok: false, status, error, cause };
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

// Opens a screen as the operator (or signed out), runs its actions and returns
// the page's text. The screenshot is written to `shot`.
export async function visit(browser, { base, session, screen, signedOut, actions = [], shot }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (!signedOut) {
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
    await page.goto(new URL(screen, base).href, { timeout: 30_000 });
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
    const text = await page.locator('body').innerText();
    await page.screenshot({ path: shot, fullPage: true });
    return {
      path: new URL(page.url()).pathname,
      text,
      notFound: /(^|\n)\s*404\s*\n+\s*Not Found/i.test(text),
    };
  } catch (error) {
    await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
    return { error: firstLine(error.message) };
  } finally {
    await context.close();
  }
}
