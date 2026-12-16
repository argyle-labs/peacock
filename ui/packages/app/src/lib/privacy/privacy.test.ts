import { beforeEach, describe, expect, it, vi } from 'vitest';
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.resetModules();
});

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

const streamOf = (chunks: string[], type: string) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const c of chunks) controller.enqueue(new TextEncoder().encode(c));
        controller.close();
      },
    }),
    { headers: { 'content-type': type } },
  );

async function privacyOn() {
  localStorage.setItem('orca-privacy', 'on');
  return import('./privacy.svelte');
}

describe('privacy mode', () => {
  it('passes responses through untouched while off', async () => {
    const { maskResponse, isPrivacyOn } = await import('./privacy.svelte');
    expect(isPrivacyOn()).toBe(false);
    const res = json({ hostname: 'node-alpha', ip: '192.0.2.4' });
    expect(await maskResponse(res)).toBe(res);
  });

  it('masks every JSON response once on, and persists the setting', async () => {
    const { maskResponse, setPrivacy } = await import('./privacy.svelte');
    const reload = vi.fn();
    setPrivacy(true, reload);
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem('orca-privacy')).toBe('on');
    const res = await maskResponse(
      json({ hostname: 'node-alpha', system_type: 'proxmox-ve', ip: '192.0.2.4' }),
    );
    expect(await res.json()).toEqual({
      hostname: 'node-1',
      system_type: 'proxmox-ve',
      ip: '192.•.•.•',
    });
  });

  it('masks text responses', async () => {
    const { maskResponse } = await privacyOn();
    const res = await maskResponse(
      new Response('listening on 192.0.2.5', { headers: { 'content-type': 'text/plain' } }),
    );
    expect(await res.text()).toBe('listening on 192.•.•.•');
  });

  it('masks server-sent events line by line across chunk boundaries', async () => {
    const { maskResponse } = await privacyOn();
    const res = await maskResponse(
      streamOf(
        [
          'event: up\ndata: {"hostname":"node-al',
          'pha","system_type":"pve"}\n\ndata: at 192.0.2.9\n',
        ],
        'text/event-stream',
      ),
    );
    expect(await res.text()).toBe(
      'event: up\ndata: {"hostname":"node-1","system_type":"pve"}\n\ndata: at 192.•.•.•\n',
    );
  });

  it('masks ndjson line by line', async () => {
    const { maskResponse } = await privacyOn();
    const res = await maskResponse(
      streamOf(['{"ip":"192.0.2.1"}\n{"ip":', '"192.0.2.2"}'], 'application/x-ndjson'),
    );
    expect(await res.text()).toBe('{"ip":"192.•.•.•"}\n{"ip":"192.•.•.•"}');
  });

  it.each([204, 205, 304])('does not touch a %i body', async status => {
    const { maskResponse } = await privacyOn();
    const res = new Response(null, { status, headers: { 'content-type': 'application/json' } });
    expect(await maskResponse(res)).toBe(res);
  });

  it('keeps an empty JSON body empty', async () => {
    const { maskResponse } = await privacyOn();
    const res = await maskResponse(
      new Response('', { headers: { 'content-type': 'application/json' } }),
    );
    expect(await res.text()).toBe('');
  });

  it('blocks binary content it cannot mask', async () => {
    const { maskResponse } = await privacyOn();
    const res = new Response(new Uint8Array([1, 2, 3]), {
      headers: { 'content-type': 'application/octet-stream' },
    });
    await expect(maskResponse(res)).rejects.toMatchObject({ reason: 'unmaskable' });
  });

  it('keeps aliases across a reload in session storage only', async () => {
    const first = await privacyOn();
    await first.maskResponse(json({ hostname: 'node-alpha', system_type: 'proxmox-ve' }));
    const stored = sessionStorage.getItem('orca-privacy-aliases') ?? '';
    expect(stored).toContain('node-1');
    expect(stored).not.toContain('node-alpha');
    vi.resetModules();
    const second = await import('./privacy.svelte');
    const res = await second.maskResponse(json({ hostname: 'node-alpha', system_type: 'pve' }));
    expect(await res.json()).toMatchObject({ hostname: 'node-1' });
  });

  it('clears aliases and salt when turned off', async () => {
    const { maskResponse, setPrivacy } = await privacyOn();
    await maskResponse(json({ hostname: 'node-alpha', system_type: 'proxmox-ve' }));
    setPrivacy(false, vi.fn());
    expect(sessionStorage.getItem('orca-privacy-aliases')).toBeNull();
    expect(sessionStorage.getItem('orca-privacy-salt')).toBeNull();
  });
});

describe('privacy mode is read-only', () => {
  async function wiredClient() {
    localStorage.setItem('orca-privacy', 'on');
    await import('$lib/clientConfig');
    const { client } = await import('$lib/client/client.gen');
    const sdk = await import('$lib/client/sdk.gen');
    const sent: Request[] = [];
    const fetch = vi.fn((input: RequestInfo | URL) => {
      sent.push(input as Request);
      return Promise.resolve(json({ items: [] }));
    });
    client.setConfig({ baseUrl: 'http://orca.example.internal', fetch });
    return { sdk, sent };
  }

  it('refuses every change before it leaves the browser', async () => {
    const { sdk, sent } = await wiredClient();
    await expect(sdk.actionDismiss({ body: { id: 'a1' } })).rejects.toMatchObject({
      name: 'PrivacyModeError',
      reason: 'read-only',
    });
    await expect(
      sdk.authChangePassword({ body: { current_password: 'a', new_password: 'b' } }),
    ).rejects.toThrow('Turn off privacy mode to make changes');
    expect(sent).toEqual([]);
  });

  it('still reads', async () => {
    const { sdk, sent } = await wiredClient();
    await sdk.actionList({ body: { state: 'all' } });
    expect(sent.map(r => new URL(r.url).pathname)).toEqual(['/api/v1/action.list']);
  });
});
