import { beforeEach, describe, expect, it, vi } from 'vitest';
import './privacy.svelte';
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

const admin = { role: 'admin', user_id: 'u1', username: 'alex' };

async function loadPrivacy() {
  const privacy = await import('./privacy.svelte');
  return {
    ...privacy,
    maskResponse: (response: Response, url: string = response.url) =>
      privacy.maskResponse(response, url, privacy.privacyGeneration()),
  };
}

async function privacyOn() {
  localStorage.setItem('orca-privacy', 'on');
  const privacy = await loadPrivacy();
  privacy.enforcePrivacyFor(admin);
  return privacy;
}

describe('privacy mode', () => {
  it('passes responses through untouched while off', async () => {
    const { maskResponse, isPrivacyOn } = await loadPrivacy();
    expect(isPrivacyOn()).toBe(false);
    const res = json({ hostname: 'node-alpha', ip: '192.0.2.4' });
    expect(await maskResponse(res)).toBe(res);
  });

  it('masks every JSON response once on, and persists the setting', async () => {
    const { maskResponse, setPrivacy } = await loadPrivacy();
    const reload = vi.fn();
    setPrivacy(true, reload);
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem('orca-privacy')).toBe('on');
    const res = await maskResponse(
      json({ hostname: 'node-alpha', system_type: 'proxmox-ve', ip: '192.0.2.4' }),
    );
    expect(await res.json()).toEqual({
      hostname: '◆node-1',
      system_type: 'proxmox-ve',
      ip: '192.•.•.•',
    });
  });

  it('masks text responses', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
    const res = await maskResponse(
      new Response('listening on 192.0.2.5', { headers: { 'content-type': 'text/plain' } }),
    );
    expect(await res.text()).toBe('listening on 192.•.•.•');
  });

  it('masks server-sent events line by line across chunk boundaries', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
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
      'event: up\ndata: {"hostname":"◆node-1","system_type":"pve"}\n\ndata: at 192.•.•.•\n',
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

  it('joins multi-line event data and masks id and event lines', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
    const res = await maskResponse(
      streamOf(
        [
          'id: node-alpha-1\nevent: system\ndata: {"hostname":\ndata: "node-alpha","system_type"',
          ':"pve"}\n\n',
        ],
        'text/event-stream',
      ),
    );
    expect(await res.text()).toBe(
      'id: ◆node-1-1\nevent: system\ndata: {"hostname":"◆node-1","system_type":"pve"}\n\n',
    );
  });

  it('keeps a CRLF split across chunks as one line ending', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
    const res = await maskResponse(
      streamOf(['data: at 192.0.2.9\r', '\n\r\ndata: 2\r\n\r\n'], 'text/event-stream'),
    );
    expect(await res.text()).toBe('data: at 192.•.•.•\n\ndata: 2\n\n');
  });

  it('redacts free text until the system list has loaded', async () => {
    const { maskResponse } = await privacyOn();
    const early = await maskResponse(
      json({
        notifications: [
          { title: 'Backup failed on attic', body: 'attic is full', severity: 'error' },
        ],
      }),
    );
    expect(await early.json()).toEqual({
      notifications: [{ title: '••••••', body: '••••••', severity: 'error' }],
    });
    const text = await maskResponse(
      new Response('attic is up', { headers: { 'content-type': 'text/plain' } }),
    );
    expect(await text.text()).toBe('••••••');
  });

  it('an empty system list still counts as loaded', async () => {
    const { maskResponse, masker } = await privacyOn();
    await maskResponse(json({ members: [] }), '/api/v1/system.list');
    expect(masker.isInventoryLoaded()).toBe(true);
  });

  it('learns hosts without digits from the system list before masking', async () => {
    const { maskResponse } = await privacyOn();
    const list = await maskResponse(
      json({
        members: [{ id: 'a', label: 'attic', peer_id: 'p', system: { system_type: 'unraid' } }],
      }),
      '/api/v1/system.list',
    );
    const [member] = ((await list.json()) as { members: { label: string }[] }).members;
    expect(member?.label).toBe('◆storage-1');
    const note = await maskResponse(json({ body: 'attic is full' }));
    expect(await note.json()).toEqual({ body: '◆storage-1 is full' });
  });

  it('gives a host the same alias in every view, once', async () => {
    const { maskResponse } = await privacyOn();
    const members = [
      { id: 'a', label: 'attic', peer_id: 'p1' },
      { id: 'b', label: '◆node-1', peer_id: 'p2' },
    ];
    const first = (await (await maskResponse(json({ members }), '/api/v1/system.list')).json()) as {
      members: { label: string }[];
    };
    const again = (await (await maskResponse(json({ members }), '/api/v1/system.list')).json()) as {
      members: { label: string }[];
    };
    expect(again).toEqual(first);
    const labels = first.members.map(m => m.label);
    expect(new Set(labels).size).toBe(2);
    expect(labels).not.toContain('attic');
    const health = await maskResponse(json({ host: '◆node-1', hostname: 'attic' }));
    expect(await health.json()).toEqual({ host: labels[1], hostname: labels[0] });
  });

  it('masks guest and cluster names from system.list everywhere', async () => {
    const { maskResponse } = await privacyOn();
    const secrets = ['alphahost', 'guest-web', 'guest-db', 'lab', 'pve-a'];
    const instances = {
      candidates: [],
      inbound_offers: [],
      stale: [],
      members: [
        {
          id: 'a',
          label: 'alphahost',
          peer_id: 'peer-alphahost',
          system: {
            hostname: 'alphahost',
            system_type: 'proxmox-ve',
            claims: [
              {
                id: '101',
                kind: 'lxc',
                name: 'guest-web',
                provider: 'proxmox',
                provider_instance: 'lab',
                runs_on: 'pve-a',
              },
              {
                id: '102',
                kind: 'qemu',
                name: 'guest-db',
                provider: 'proxmox',
                provider_instance: 'lab',
              },
            ],
          },
        },
      ],
    };
    const snapshot = {
      candidates: [],
      inbound_offers: [],
      stale: [],
      members: [],
      clusters: [{ endpoint: 'lab', name: 'lab', nodes: [{ name: 'pve-a' }], quorate: true }],
      cluster_membership: { 'peer-alphahost': 'lab' },
    };
    const outs = [
      await (await maskResponse(json(instances), '/api/v1/system.list')).text(),
      await (await maskResponse(json(snapshot), '/api/v1/system.list')).text(),
      await (await maskResponse(json({ title: 'guest-web on lab stopped' }))).text(),
    ];
    for (const out of outs)
      for (const secret of secrets)
        expect(out).not.toMatch(new RegExp(`(?<![\\w-])${secret}(?![\\w-])`));
  });

  it('masks cluster names from a snapshot that carries no members', async () => {
    const { maskResponse } = await privacyOn();
    const snapshot = {
      clusters: [{ name: 'lab', quorate: true }],
      cluster_membership: { p: 'lab' },
    };
    const out = await (await maskResponse(json(snapshot), '/api/v1/system.list')).text();
    expect(out).not.toMatch(/(?<![\w-])lab(?![\w-])/);
  });

  it.each(['nas.lan', 'plex.home', 'nas.lab'])(
    'masks a bare host name %s in a tool field',
    async host => {
      const { maskResponse, masker } = await privacyOn();
      masker.learn([]);
      const out = (await (await maskResponse(json({ tool: host, tool_name: host }))).json()) as {
        tool: string;
        tool_name: string;
      };
      expect(out.tool).not.toBe(host);
      expect(out.tool_name).not.toBe(host);
    },
  );

  it('masks a tool value that carries a host', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
    const out = await maskResponse(
      json({ tool: 'ssh nas.lab', toolName: 'system.update@nas.lab', tool_name: 'notify.list' }),
    );
    expect(await out.json()).toEqual({
      tool: 'ssh ••••.••••',
      toolName: 'system.update@••••.••••',
      tool_name: 'notify.list',
    });
  });

  it('learns the inventory before releasing any other response', async () => {
    const { privacyFetch, displayText } = await privacyOn();
    const order: string[] = [];
    const inner = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const target =
        input instanceof Request ? input.url : input instanceof URL ? input.href : input;
      const path = new URL(target, 'http://localhost').pathname;
      const body = typeof init?.body === 'string' ? init.body : '';
      order.push(`${path} ${body}`);
      if (path === '/api/v1/system.list' && body.includes('snapshot')) {
        await new Promise(r => setTimeout(r, 20));
        return json({ clusters: [{ name: 'lab' }], cluster_membership: { p: 'lab' } });
      }
      if (path === '/api/v1/system.list')
        return json({
          members: [
            {
              id: 'a',
              label: 'alphahost',
              peer_id: 'p',
              system: {
                claims: [{ id: '1', kind: 'lxc', name: 'guest-web', provider_instance: 'lab' }],
              },
            },
          ],
        });
      return json({
        notifications: [{ title: 'guest-web on lab is down', body: 'alphahost lost guest-web' }],
      });
    });
    const fetcher = privacyFetch(inner);
    const text = await (await fetcher('/api/v1/notify.list', { method: 'POST' })).text();
    expect(order.at(-1)).toContain('/api/v1/notify.list');
    for (const secret of ['lab', 'guest-web', 'alphahost'])
      expect(text).not.toMatch(new RegExp(`(?<![\\w-])${secret}(?![\\w-])`));
    expect(displayText('could not reach guest-web')).not.toContain('guest-web');
  });

  describe('priming the inventory', () => {
    const list = () => json({ members: [{ id: 'a', label: 'alphahost', peer_id: 'p' }] });
    const note = () => json({ notifications: [{ title: 'alphahost is down' }] });
    const pathOfCall = (input: RequestInfo | URL) =>
      new URL(input instanceof Request ? input.url : String(input), 'http://localhost').pathname;

    it.each([
      ['rejected', () => Promise.reject(new TypeError('Failed to fetch'))],
      ['not ok', () => Promise.resolve(new Response('nope', { status: 503 }))],
    ])('refuses to show anything when priming is %s, then retries', async (_, failing) => {
      const { privacyFetch, PrivacyModeError } = await privacyOn();
      let fail = true;
      const inner = vi.fn((input: RequestInfo | URL) => {
        if (pathOfCall(input) === '/api/v1/system.list')
          return fail ? failing() : Promise.resolve(list());
        return Promise.resolve(note());
      });
      const fetcher = privacyFetch(inner);
      await expect(fetcher('/api/v1/notify.list', { method: 'POST' })).rejects.toBeInstanceOf(
        PrivacyModeError,
      );
      fail = false;
      const text = await (await fetcher('/api/v1/notify.list', { method: 'POST' })).text();
      expect(text).not.toContain('alphahost');
    });

    it('gives up on a hung system.list and fails closed', async () => {
      vi.useFakeTimers();
      try {
        const { privacyFetch } = await privacyOn();
        const inner = vi.fn((input: RequestInfo | URL) =>
          pathOfCall(input) === '/api/v1/system.list'
            ? new Promise<Response>(() => undefined)
            : Promise.resolve(note()),
        );
        const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
        const outcome = expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
        await vi.advanceTimersByTimeAsync(10_000);
        await outcome;
      } finally {
        vi.useRealTimers();
      }
    });

    it('gives up on a system.list body that stalls after its headers', async () => {
      vi.useFakeTimers();
      try {
        const { privacyFetch } = await privacyOn();
        const stalled = () =>
          new Response(new ReadableStream({ start: () => undefined }), {
            headers: { 'content-type': 'application/json' },
          });
        const inner = vi.fn((input: RequestInfo | URL) =>
          Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? stalled() : note()),
        );
        const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
        const outcome = expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
        await vi.advanceTimersByTimeAsync(10_000);
        await outcome;
      } finally {
        vi.useRealTimers();
      }
    });

    const bodyOf = (input: RequestInfo | URL, init?: RequestInit) =>
      typeof init?.body === 'string' ? init.body : '';

    it('gives each caller the primed system.list for its own body', async () => {
      const { privacyFetch } = await privacyOn();
      const inner = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (pathOfCall(input) !== '/api/v1/system.list') return Promise.resolve(note());
        const body = bodyOf(input, init);
        if (body.includes('instances')) return Promise.resolve(list());
        if (body.includes('snapshot')) return Promise.resolve(json({ clusters: [] }));
        return Promise.resolve(json({ members: [], other: true }));
      });
      const fetcher = privacyFetch(inner);
      const instances = await fetcher('/api/v1/system.list', {
        method: 'POST',
        body: '{"instances":true}',
      });
      const snapshot = await fetcher('/api/v1/system.list', {
        method: 'POST',
        body: '{"snapshot":true}',
      });
      const other = await fetcher('/api/v1/system.list', { method: 'POST', body: '{"limit":5}' });
      expect(await instances.json()).toMatchObject({ members: [{ id: 'a' }] });
      expect(await snapshot.json()).toEqual({ clusters: [] });
      expect(await other.json()).toEqual({ members: [], other: true });
      expect(inner.mock.calls.map(([input, init]) => bodyOf(input, init))).toEqual([
        '{"instances":true}',
        '{"snapshot":true}',
        '{"limit":5}',
      ]);
    });

    it('shares the primed system.list with the first caller', async () => {
      const { privacyFetch } = await privacyOn();
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
      );
      const fetcher = privacyFetch(inner);
      await fetcher('/api/v1/system.list', { method: 'POST', body: '{"instances":true}' });
      await fetcher('/api/v1/system.list', { method: 'POST', body: '{"snapshot":true}' });
      await fetcher('/api/v1/notify.list', { method: 'POST' });
      expect(inner.mock.calls.map(([input]) => pathOfCall(input))).toEqual([
        '/api/v1/system.list',
        '/api/v1/system.list',
        '/api/v1/notify.list',
      ]);
    });

    it('fetches a fresh system.list once the primed one is a few seconds old', async () => {
      vi.useFakeTimers();
      try {
        const { privacyFetch } = await privacyOn();
        const inner = vi.fn((input: RequestInfo | URL) =>
          Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
        );
        const fetcher = privacyFetch(inner);
        await fetcher('/api/v1/notify.list', { method: 'POST' });
        await vi.advanceTimersByTimeAsync(5_000);
        await fetcher('/api/v1/system.list', { method: 'POST', body: '{"instances":true}' });
        expect(
          inner.mock.calls.filter(([input]) => pathOfCall(input) === '/api/v1/system.list'),
        ).toHaveLength(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([
      ['signs out', null],
      ['changes to another admin', { role: 'admin', user_id: 'u9', username: 'kit' }],
    ] as const)('forgets the inventory when the user %s', async (_, next) => {
      const { privacyFetch, enforcePrivacyFor, masker } = await privacyOn();
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
      );
      await privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
      expect(masker.aliases()).not.toEqual([]);
      enforcePrivacyFor(next);
      expect(masker.aliases()).toEqual([]);
    });

    it('never hands one user the system.list primed for another', async () => {
      const { privacyFetch, enforcePrivacyFor } = await privacyOn();
      let owner = 'alphahost';
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(
          pathOfCall(input) === '/api/v1/system.list'
            ? json({ members: [{ id: owner, label: owner, peer_id: 'p' }] })
            : note(),
        ),
      );
      const fetcher = privacyFetch(inner);
      await fetcher('/api/v1/notify.list', { method: 'POST' });
      enforcePrivacyFor({ role: 'admin', user_id: 'u9', username: 'kit' });
      owner = 'betahost';
      const res = await fetcher('/api/v1/system.list', {
        method: 'POST',
        body: '{"instances":true}',
      });
      expect(await res.json()).toMatchObject({ members: [{ id: '◆system-1' }] });
      expect(
        inner.mock.calls.filter(([input]) => pathOfCall(input) === '/api/v1/system.list'),
      ).toHaveLength(4);
    });

    it('drops a priming result that lands after privacy was reset', async () => {
      const { privacyFetch, setPrivacy, masker } = await privacyOn();
      let release: () => void = () => undefined;
      const gate = new Promise<void>(done => {
        release = done;
      });
      const inner = vi.fn(async (input: RequestInfo | URL) => {
        if (pathOfCall(input) !== '/api/v1/system.list') return note();
        await gate;
        return list();
      });
      const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
      await new Promise(done => setTimeout(done, 0));
      expect(inner).toHaveBeenCalled();
      setPrivacy(false, vi.fn());
      setPrivacy(true, vi.fn());
      release();
      await expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
      expect(masker.aliases()).toEqual([]);
    });

    it('refuses a response that lands after the admin changes', async () => {
      const { privacyFetch, enforcePrivacyFor } = await privacyOn();
      let release: () => void = () => undefined;
      const gate = new Promise<void>(done => {
        release = done;
      });
      const inner = vi.fn(async (input: RequestInfo | URL) => {
        if (pathOfCall(input) === '/api/v1/system.list') return list();
        await gate;
        return json({ members: [{ label: 'alphahost' }] });
      });
      const pending = privacyFetch(inner)('/api/v1/mesh.list', { method: 'POST' });
      await vi.waitFor(() => {
        expect(inner.mock.calls.map(([input]) => pathOfCall(input))).toContain('/api/v1/mesh.list');
      });
      enforcePrivacyFor({ role: 'admin', user_id: 'u9', username: 'kit' });
      release();
      await expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
    });

    it('waits for a signed-in admin before priming', async () => {
      localStorage.setItem('orca-privacy', 'on');
      const { privacyFetch, enforcePrivacyFor } = await import('./privacy.svelte');
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
      );
      const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
      await new Promise(done => setTimeout(done, 10));
      expect(inner).not.toHaveBeenCalled();
      enforcePrivacyFor(admin);
      expect(await (await pending).text()).not.toContain('alphahost');
    });

    it('never primes for a member, and fails the waiting call closed', async () => {
      localStorage.setItem('orca-privacy', 'on');
      const { privacyFetch, enforcePrivacyFor } = await import('./privacy.svelte');
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
      );
      const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
      enforcePrivacyFor({ role: 'member', user_id: 'u2', username: 'sam' }, vi.fn());
      await expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
      expect(inner).not.toHaveBeenCalled();
    });

    it('reaches the session check and health probe while priming fails', async () => {
      const { privacyFetch } = await privacyOn();
      const inner = vi.fn((input: RequestInfo | URL) => {
        const path = pathOfCall(input);
        if (path === '/api/v1/system.list')
          return Promise.resolve(new Response('expired', { status: 401 }));
        if (path === '/api/auth/web/me')
          return Promise.resolve(
            new Response(JSON.stringify({ error: 'not signed in' }), {
              status: 401,
              headers: { 'content-type': 'application/json' },
            }),
          );
        return Promise.resolve(json({ ok: true }));
      });
      const fetcher = privacyFetch(inner);
      await expect(fetcher('/api/v1/notify.list', { method: 'POST' })).rejects.toMatchObject({
        reason: 'unmaskable',
      });
      expect((await fetcher('/api/auth/web/me')).status).toBe(401);
      expect((await fetcher('/api/health')).status).toBe(200);
    });

    it('primes again after privacy is turned off and back on', async () => {
      const { privacyFetch, setPrivacy } = await privacyOn();
      const inner = vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(pathOfCall(input) === '/api/v1/system.list' ? list() : note()),
      );
      const fetcher = privacyFetch(inner);
      await fetcher('/api/v1/notify.list', { method: 'POST' });
      setPrivacy(false, vi.fn());
      setPrivacy(true, vi.fn());
      await fetcher('/api/v1/notify.list', { method: 'POST' });
      expect(
        inner.mock.calls.filter(([input]) => pathOfCall(input) === '/api/v1/system.list'),
      ).toHaveLength(4);
    });
  });

  it('keeps tool names and dotted identifiers readable', async () => {
    const { maskResponse, masker } = await privacyOn();
    masker.learn([]);
    const out = await maskResponse(
      json({
        items: [
          {
            tool: 'system.update',
            detail: 'runs system.update then plugin.list on host.example.com',
          },
        ],
      }),
    );
    expect(await out.json()).toEqual({
      items: [
        { tool: 'system.update', detail: 'runs system.update then plugin.list on ••••.••••' },
      ],
    });
  });

  it('keeps aliases in memory only', async () => {
    const { maskResponse } = await privacyOn();
    await maskResponse(json({ hostname: 'node-alpha', system_type: 'proxmox-ve' }));
    const persisted = JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
    ]);
    expect(persisted).not.toContain('node-alpha');
    expect(persisted).not.toContain('◆node-1');
  });

  it('takes the earliest claim another tab announces', async () => {
    const other = new BroadcastChannel('orca-privacy-aliases-v2');
    const messages: unknown[] = [];
    other.onmessage = (event: MessageEvent) => {
      messages.push(event.data);
    };
    const { maskResponse } = await privacyOn();
    await maskResponse(json({ hostname: 'node-alpha', system_type: 'proxmox-ve' }));
    await new Promise(done => setTimeout(done, 10));
    expect(messages[0]).toEqual({ kind: 'hello', owner: 'u1' });
    other.postMessage({
      kind: 'claims',
      owner: 'u1',
      claims: [['node-alpha', { alias: '◆node-9', stamp: 0, tab: 'tab-0' }]],
    });
    await new Promise(done => setTimeout(done, 10));
    const res = await maskResponse(json({ hostname: 'node-alpha', system_type: 'pve' }));
    expect(await res.json()).toMatchObject({ hostname: '◆node-9' });
    other.close();
  });

  it('ignores aliases and greetings from a tab signed in as someone else', async () => {
    const other = new BroadcastChannel('orca-privacy-aliases-v2');
    const messages: unknown[] = [];
    other.onmessage = (event: MessageEvent) => {
      messages.push(event.data);
    };
    const { maskResponse, masker, enforcePrivacyFor } = await privacyOn();
    enforcePrivacyFor({ role: 'admin', user_id: 'lone-admin', username: 'lee' });
    await new Promise(done => setTimeout(done, 10));
    messages.length = 0;
    other.postMessage({
      kind: 'claims',
      owner: 'stranger',
      claims: [['node-alpha', { alias: '◆node-9', stamp: 0, tab: 'tab-0' }]],
    });
    other.postMessage({ kind: 'hello', owner: 'stranger' });
    await new Promise(done => setTimeout(done, 10));
    expect(masker.aliases().map(([name]) => name)).not.toContain('node-alpha');
    expect(messages.filter(m => (m as { owner: string }).owner !== 'stranger')).toEqual([]);
    const res = await maskResponse(json({ hostname: 'node-alpha', system_type: 'pve' }));
    expect(await res.json()).toMatchObject({ hostname: '◆node-1' });
    other.close();
  });

  it.each([
    ['null', null],
    ['a string', 'claims'],
    ['no owner', { kind: 'hello' }],
    ['a numeric owner', { kind: 'hello', owner: 1 }],
    ['claims that are not a list', { kind: 'claims', owner: 'lone-admin', claims: 'x' }],
    ['claims with a bare number', { kind: 'claims', owner: 'lone-admin', claims: [1] }],
    ['claims with a null claim', { kind: 'claims', owner: 'lone-admin', claims: [['x', null]] }],
    [
      'claims with wrong-typed fields',
      {
        kind: 'claims',
        owner: 'lone-admin',
        claims: [['node-alpha', { alias: '◆node-9', stamp: '0', tab: 'tab-0' }]],
      },
    ],
    [
      'claims with one bad entry among good ones',
      {
        kind: 'claims',
        owner: 'lone-admin',
        claims: [
          ['node-alpha', { alias: '◆node-9', stamp: 0, tab: 'tab-0' }],
          ['node-beta', { alias: 7, stamp: 0, tab: 'tab-0' }],
        ],
      },
    ],
    [
      'an unknown kind',
      {
        kind: 'other',
        owner: 'lone-admin',
        claims: [['node-alpha', { alias: '◆node-9', stamp: 0, tab: 'tab-0' }]],
      },
    ],
  ])('drops a channel message that is %s', async (_, message) => {
    const other = new BroadcastChannel('orca-privacy-aliases-v2');
    const replies: unknown[] = [];
    other.onmessage = (event: MessageEvent) => {
      replies.push(event.data);
    };
    const { masker, enforcePrivacyFor } = await privacyOn();
    const owner = crypto.randomUUID();
    enforcePrivacyFor({ role: 'admin', user_id: owner, username: 'lee' });
    await new Promise(done => setTimeout(done, 10));
    replies.length = 0;
    const errors = vi.spyOn(console, 'error');
    other.postMessage(
      typeof message === 'object' &&
        message !== null &&
        'owner' in message &&
        message.owner === 'lone-admin'
        ? { ...message, owner }
        : message,
    );
    await new Promise(done => setTimeout(done, 10));
    expect(replies.filter(m => (m as { owner?: unknown } | null)?.owner === owner)).toEqual([]);
    expect(masker.aliases()).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    other.close();
  });

  it('announces aliases only once an admin is known', async () => {
    const other = new BroadcastChannel('orca-privacy-aliases-v2');
    const messages: unknown[] = [];
    other.onmessage = (event: MessageEvent) => {
      messages.push(event.data);
    };
    localStorage.setItem('orca-privacy', 'on');
    const { maskResponse, enforcePrivacyFor } = await loadPrivacy();
    const listing = () =>
      json({ members: [{ id: 'node-unclaimed', label: 'node-unclaimed', peer_id: 'p' }] });
    const before = await maskResponse(listing(), 'http://orca.test/api/v1/system.list');
    expect(await before.text()).not.toContain('node-unclaimed');
    await new Promise(done => setTimeout(done, 10));
    expect(JSON.stringify(messages)).not.toContain('node-unclaimed');
    const owner = crypto.randomUUID();
    enforcePrivacyFor({ role: 'admin', user_id: owner, username: 'a' });
    await maskResponse(listing(), 'http://orca.test/api/v1/system.list');
    await new Promise(done => setTimeout(done, 10));
    expect(
      messages.some(
        m =>
          (m as { owner?: string }).owner === owner && JSON.stringify(m).includes('node-unclaimed'),
      ),
    ).toBe(true);
    other.close();
  });

  describe('an admin switch while a response is still arriving', () => {
    async function watched() {
      const other = new BroadcastChannel('orca-privacy-aliases-v2');
      const messages: unknown[] = [];
      other.onmessage = (event: MessageEvent) => {
        messages.push(event.data);
      };
      const privacy = await privacyOn();
      privacy.enforcePrivacyFor({ role: 'admin', user_id: crypto.randomUUID(), username: 'a' });
      const next = crypto.randomUUID();
      const switchAdmin = () => {
        privacy.enforcePrivacyFor({ role: 'admin', user_id: next, username: 'b' });
      };
      const leaked = () =>
        messages.some(
          m => (m as { owner?: string }).owner === next && JSON.stringify(m).includes('alphahost'),
        );
      return { ...privacy, other, leaked, switchAdmin };
    }

    function trickle(type: string) {
      let push: (text: string) => void = () => undefined;
      let end: () => void = () => undefined;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          push = text => {
            controller.enqueue(new TextEncoder().encode(text));
          };
          end = () => {
            controller.close();
          };
        },
      });
      return {
        response: new Response(body, { headers: { 'content-type': type } }),
        push: (text: string) => {
          push(text);
        },
        end: () => {
          end();
        },
      };
    }

    it.each(['application/json', 'text/plain'])(
      'fails closed when the %s body finishes after the switch',
      async type => {
        const { maskResponse, switchAdmin, other, leaked } = await watched();
        const body = trickle(type);
        const pending = maskResponse(body.response, 'http://orca.test/api/v1/notify.list');
        body.push(type === 'text/plain' ? 'rebooting alphahost' : '{"hostname":"alphahost"');
        switchAdmin();
        body.push(type === 'text/plain' ? '' : ',"system_type":"pve"}');
        body.end();
        await expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
        await new Promise(done => setTimeout(done, 10));
        expect(leaked()).toBe(false);
        other.close();
      },
    );

    it.each([
      [
        'text/event-stream',
        'data: {"hostname":"node-before"}\n\n',
        'data: rebooting alphahost\n\n',
      ],
      ['application/x-ndjson', '{"hostname":"node-before"}\n', '{"hostname":"alphahost"}\n'],
    ])('fails closed when a %s stream outlives the switch', async (type, first, second) => {
      const { maskResponse, switchAdmin, other, leaked } = await watched();
      const body = trickle(type);
      const masked = await maskResponse(body.response, 'http://orca.test/api/v1/events');
      const reader = masked.body?.getReader();
      if (!reader) throw new Error('no body');
      body.push(first);
      await reader.read();
      switchAdmin();
      body.push(second);
      await expect(reader.read()).rejects.toMatchObject({ reason: 'unmaskable' });
      await new Promise(done => setTimeout(done, 10));
      expect(leaked()).toBe(false);
      other.close();
    });
  });

  it('turns on at once when another tab turns privacy mode on', async () => {
    const { followPrivacyAcrossTabs, isPrivacyOn, mutationsLocked } =
      await import('./privacy.svelte');
    const reload = vi.fn();
    const stop = followPrivacyAcrossTabs(reload);
    localStorage.setItem('orca-privacy', 'on');
    dispatchEvent(new StorageEvent('storage', { key: 'orca-privacy', newValue: 'on' }));
    expect(isPrivacyOn()).toBe(true);
    expect(mutationsLocked()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    dispatchEvent(new StorageEvent('storage', { key: 'orca-theme', newValue: 'x' }));
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
    localStorage.removeItem('orca-privacy');
    dispatchEvent(new StorageEvent('storage', { key: 'orca-privacy', newValue: null }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['turns privacy mode off', 'orca-privacy'],
    ['clears storage', null],
  ])('stays masked until the reload when another tab %s', async (_, key) => {
    const { followPrivacyAcrossTabs, isPrivacyOn, mutationsLocked, masker, displayText } =
      await privacyOn();
    masker.learn([{ name: 'alphahost', prefix: 'node-' }]);
    expect(displayText('alphahost at 192.0.2.7')).toBe('◆node-1 at 192.•.•.•');
    const reload = vi.fn();
    const stop = followPrivacyAcrossTabs(reload);
    if (key === null) localStorage.clear();
    else localStorage.removeItem(key);
    dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isPrivacyOn()).toBe(true);
    expect(mutationsLocked()).toBe(true);
    expect(masker.aliases()).toEqual([]);
    expect(displayText('alphahost at 192.0.2.7')).not.toMatch(/alphahost|192\.0\.2\.7/);
    expect(displayText('alphahost')).not.toContain('alphahost');
    expect(displayText('rebooting alphahost now')).not.toContain('alphahost');
    stop();
  });

  it('forgets aliases when turned off, and stays masked until the reload', async () => {
    const { maskResponse, setPrivacy, masker, isPrivacyOn, mutationsLocked } = await privacyOn();
    await maskResponse(json({ hostname: 'node-alpha', system_type: 'proxmox-ve' }));
    const reload = vi.fn();
    setPrivacy(false, reload);
    expect(masker.aliases()).toEqual([]);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isPrivacyOn()).toBe(true);
    expect(mutationsLocked()).toBe(true);
  });

  it.each([
    ['the admin signs out', null],
    ['the session expires', null],
    ['the admin becomes a member', { role: 'member', user_id: 'u1', username: 'alex' }],
  ] as const)('stays masked and reloads to turn off when %s', async (_, user) => {
    const { enforcePrivacyFor, isPrivacyOn, mutationsLocked, privacyOffPending, masker } =
      await privacyOn();
    const { errorMessage } = await import('$lib/utils/error');
    masker.learn([{ name: 'alphahost', prefix: 'node-' }]);
    const reload = vi.fn();
    enforcePrivacyFor(user, reload);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isPrivacyOn()).toBe(true);
    expect(mutationsLocked()).toBe(true);
    expect(privacyOffPending()).toBe(true);
    expect(localStorage.getItem('orca-privacy')).toBeNull();
    expect(errorMessage(new Error('could not reach alphahost'))).not.toContain('alphahost');
    enforcePrivacyFor(user, reload);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the admin signs out', null],
    ['the admin becomes a member', { role: 'member', user_id: 'u1', username: 'alex' }],
  ] as const)('fails a call waiting for an admin closed when %s', async (_, user) => {
    localStorage.setItem('orca-privacy', 'on');
    const { privacyFetch, enforcePrivacyFor } = await import('./privacy.svelte');
    const inner = vi.fn(() => Promise.resolve(json({ hostname: 'alphahost' })));
    const pending = privacyFetch(inner)('/api/v1/notify.list', { method: 'POST' });
    enforcePrivacyFor(user, vi.fn());
    await expect(pending).rejects.toMatchObject({ reason: 'unmaskable' });
    expect(inner).not.toHaveBeenCalled();
  });

  it('stays masked without reloading when storage cannot forget privacy', async () => {
    const { enforcePrivacyFor, isPrivacyOn, mutationsLocked, privacyOffStuck, masker } =
      await privacyOn();
    masker.learn([{ name: 'alphahost', prefix: 'node-' }]);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const reload = vi.fn();
    enforcePrivacyFor(null, reload);
    vi.restoreAllMocks();
    expect(reload).not.toHaveBeenCalled();
    expect(isPrivacyOn()).toBe(true);
    expect(mutationsLocked()).toBe(true);
    expect(privacyOffStuck()).toBe(true);
    expect(masker.aliases()).toEqual([]);
  });

  it('reloads on its own at most once per tab', async () => {
    const first = await privacyOn();
    const reload = vi.fn();
    first.enforcePrivacyFor(null, reload);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.resetModules();
    const second = await privacyOn();
    second.enforcePrivacyFor(null, reload);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.privacyOffStuck()).toBe(true);
  });

  it('stays on for an admin', async () => {
    const { enforcePrivacyFor, isPrivacyOn } = await privacyOn();
    enforcePrivacyFor({ role: 'admin', user_id: 'u1', username: 'alex' });
    expect(isPrivacyOn()).toBe(true);
  });
});

describe('privacy mode is read-only', () => {
  async function wiredClient() {
    localStorage.setItem('orca-privacy', 'on');
    await import('$lib/clientConfig');
    const { client } = await import('$lib/client/client.gen');
    const { privacyFetch, enforcePrivacyFor } = await import('./privacy.svelte');
    enforcePrivacyFor(admin);
    const sdk = await import('$lib/client/sdk.gen');
    const sent: Request[] = [];
    const fetch = vi.fn((input: RequestInfo | URL) => {
      sent.push(input as Request);
      return Promise.resolve(json({ items: [] }));
    });
    client.setConfig({ baseUrl: 'http://orca.example.internal', fetch: privacyFetch(fetch) });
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

  it.each([
    ['lazylibrarian.wanted.search', { endpoint: 'e1' }],
    ['proxmox.guest.audit', { execute: true }],
    ['files.read', { path: '/etc/hosts' }],
    ['files.search', { query: 'x' }],
    ['service.instance.audit', {}],
  ])('refuses %s', async (tool, body) => {
    const { sent } = await wiredClient();
    const { client } = await import('$lib/client/client.gen');
    await expect(client.post({ url: `/api/v1/${tool}`, body })).rejects.toMatchObject({
      reason: 'read-only',
    });
    expect(sent).toEqual([]);
  });

  it('forces dry runs and drops execute at every depth', async () => {
    const { sent } = await wiredClient();
    const { client } = await import('$lib/client/client.gen');
    await client.post({
      url: '/api/v1/system.list',
      body: { execute: true, dryRun: false, nested: { dry_run: false, execute: 'yes' } },
    });
    expect(await sent.find(r => r instanceof Request)?.json()).toEqual({
      dryRun: true,
      nested: { dry_run: true },
    });
  });

  it('inspects a JSON body whatever its content type', async () => {
    const { sent } = await wiredClient();
    const { client } = await import('$lib/client/client.gen');
    await client.post({
      url: '/api/v1/system.list',
      body: JSON.stringify({ execute: true }),
      bodySerializer: null,
      headers: { 'content-type': 'text/plain' },
    });
    expect(await sent.find(r => r instanceof Request)?.json()).toEqual({ dryRun: true });
  });

  it('allows the health probe', async () => {
    const { sent } = await wiredClient();
    const { client } = await import('$lib/client/client.gen');
    await client.get({ url: '/api/health' });
    expect(sent.map(r => new URL(r.url).pathname)).toEqual(['/api/health']);
  });

  it('masks server-sent events read through the generated client', async () => {
    localStorage.setItem('orca-privacy', 'on');
    await import('$lib/clientConfig');
    const { client } = await import('$lib/client/client.gen');
    const { privacyFetch, enforcePrivacyFor } = await import('./privacy.svelte');
    enforcePrivacyFor(admin);
    client.setConfig({
      baseUrl: 'http://orca.example.internal',
      fetch: privacyFetch(input =>
        Promise.resolve(
          input instanceof Request
            ? streamOf(
                ['data: {"hostname":"node-alpha","ip":"192.0.2.7"}\n\n'],
                'text/event-stream',
              )
            : json({ members: [] }),
        ),
      ),
    });
    const { stream } = await client.sse.post({
      url: '/api/v1/system.list',
      sseMaxRetryAttempts: 1,
    });
    const first = await stream.next();
    expect(first.value).toEqual({ hostname: '◆system-1', ip: '192.•.•.•' });
  });

  it('still reads', async () => {
    const { sdk, sent } = await wiredClient();
    await sdk.actionList({ body: { state: 'all' } });
    expect(sent.map(r => new URL(r instanceof Request ? r.url : String(r)).pathname)).toEqual([
      '/api/v1/system.list',
      '/api/v1/system.list',
      '/api/v1/action.list',
    ]);
  });
});
