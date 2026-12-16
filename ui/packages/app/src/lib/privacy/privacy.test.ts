import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

describe('privacy mode', () => {
  it('passes responses through untouched while off', async () => {
    const { maskResponse, isPrivacyOn } = await import('./privacy.svelte');
    expect(isPrivacyOn()).toBe(false);
    const res = json({ hostname: 'frigg', ip: '10.0.0.4' });
    expect(await maskResponse(res)).toBe(res);
  });

  it('masks every JSON response once on, and persists the setting', async () => {
    const { maskResponse, setPrivacy } = await import('./privacy.svelte');
    const reload = vi.fn();
    setPrivacy(true, reload);
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem('orca-privacy')).toBe('on');
    const res = await maskResponse(
      json({ hostname: 'frigg', system_type: 'proxmox-ve', ip: '10.0.0.4' }),
    );
    expect(await res.json()).toEqual({
      hostname: 'node-1',
      system_type: 'proxmox-ve',
      ip: '10.•.•.•',
    });
  });

  it('masks text responses', async () => {
    localStorage.setItem('orca-privacy', 'on');
    const { maskResponse } = await import('./privacy.svelte');
    const res = await maskResponse(
      new Response('listening on 192.168.1.5', { headers: { 'content-type': 'text/plain' } }),
    );
    expect(await res.text()).toBe('listening on 192.•.•.•');
  });

  it('keeps aliases across a reload', async () => {
    localStorage.setItem('orca-privacy', 'on');
    const first = await import('./privacy.svelte');
    await first.maskResponse(json({ hostname: 'frigg', system_type: 'proxmox-ve' }));
    vi.resetModules();
    const second = await import('./privacy.svelte');
    expect(second.masker.maskText('frigg')).toBe('node-1');
  });
});
