import { describe, expect, it, vi } from 'vitest';
import { createMockFetch } from './api';
import { ADMIN_ID, IDS, MEMBER_ID } from './data';
import { createMockDesign } from './state.svelte';

const post = (path: string, body: unknown) =>
  new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body) });

describe('mock design state', () => {
  it('moves an approved request out of the queue and into the member notifications', () => {
    const { data, actions } = createMockDesign();
    const before = data.notifications.filter(n => n.user === MEMBER_ID).length;
    actions.decide('r1', true);
    expect(data.requests.filter(r => r.status === 'pending').map(r => r.id)).not.toContain('r1');
    const mine = data.notifications.filter(n => n.user === MEMBER_ID);
    expect(mine).toHaveLength(before + 1);
    expect(mine[0]?.title).toBe('Access approved');
    expect(data.myServices[MEMBER_ID]?.find(s => s.serviceId === IDS.photos1)?.access).toBe(
      'granted',
    );
  });

  it('tags the share when a service mounts it', () => {
    const { data, actions } = createMockDesign();
    actions.mount(IDS.media1, {
      shareId: 'nas1-downloads',
      path: '/mnt/downloads',
      level: 'guest',
      readOnly: false,
    });
    const share = data.systems.flatMap(s => s.shares).find(s => s.id === 'nas1-downloads');
    expect(share?.tags).toContain('media-1');
  });

  it('settles a backup run to a passing state', () => {
    vi.useFakeTimers();
    const { data, actions } = createMockDesign();
    actions.runBackup(IDS.node1, 'node1-offsite');
    const backup = data.systems
      .find(s => s.id === IDS.node1)
      ?.backups.find(b => b.id === 'node1-offsite');
    expect(backup?.state).toBe('running');
    vi.runAllTimers();
    expect(backup?.status).toBe('Healthy');
    vi.useRealTimers();
  });

  it('answers notify.list for the signed-in role and dismisses through notify.update', async () => {
    localStorage.setItem('peacock-mock-role', 'super-admin');
    const { data, actions } = createMockDesign();
    const mockFetch = createMockFetch(data, actions);
    const list = (await (await mockFetch(post('/api/v1/notify.list', {}))).json()) as {
      notifications: { key: string; userId: string; state: string }[];
    };
    expect(list.notifications.length).toBeGreaterThan(0);
    expect(list.notifications.every(n => n.userId === ADMIN_ID)).toBe(true);
    const key = list.notifications[0]?.key;
    await mockFetch(post('/api/v1/notify.update', { key, action: 'dismiss' }));
    expect(data.notifications.find(n => n.id === key)?.read).toBe(true);
  });

  it('lists pending requests as approvals and approves or denies them', async () => {
    localStorage.setItem('peacock-mock-role', 'super-admin');
    const { data, actions } = createMockDesign();
    const mockFetch = createMockFetch(data, actions);
    const list = (await (
      await mockFetch(post('/api/v1/action.list', { state: 'pending' }))
    ).json()) as { items: { id: string; detail: string }[] };
    expect(list.items.map(i => i.id)).toEqual(['r1', 'r2', 'r3']);
    expect(list.items[0]?.detail).toContain('member-1 wants photos-1');
    await mockFetch(post('/api/v1/action.complete', { id: 'r1' }));
    await mockFetch(post('/api/v1/action.dismiss', { id: 'r2' }));
    expect(data.requests.map(r => r.status)).toEqual(['approved', 'denied', 'pending']);
  });

  it('refuses approvals to members', async () => {
    localStorage.setItem('peacock-mock-role', 'member');
    const { data, actions } = createMockDesign();
    const res = await createMockFetch(data, actions)(post('/api/v1/action.list', {}));
    expect(res.status).toBe(403);
  });

  it('starts a restore job that the ticker completes', () => {
    const { data, actions, tick } = createMockDesign();
    const id = actions.restore(IDS.media1, 'media-1-config', IDS.ctMedia);
    const job = data.jobs.find(j => j.id === id);
    expect(job?.status).toBe('running');
    for (let i = 0; i < 30; i += 1) tick();
    expect(job?.status).toBe('done');
  });

  it('creates a service and announces it to admins', () => {
    const { data, actions } = createMockDesign();
    const id = actions.createService('syncthing', 'sync-1', IDS.ctTools);
    expect(data.services.find(s => s.id === id)?.host).toBe(IDS.ctTools);
    expect(data.notifications[0]?.title).toBe('Service provisioned');
  });

  it('applies grants and scenes', () => {
    const { data, actions } = createMockDesign();
    actions.setGrant(IDS.groupFriends, IDS.music1, 'use');
    expect(
      data.groups
        .find(g => g.id === IDS.groupFriends)
        ?.grants.some(g => g.serviceId === IDS.music1),
    ).toBe(true);
    actions.runScene('All off');
    expect(data.home.lights.every(l => !l.on)).toBe(true);
  });

  it('answers a signed-out /me without an error status', async () => {
    localStorage.setItem('peacock-mock-role', 'signed-out');
    const { data, actions } = createMockDesign();
    const res = await createMockFetch(data, actions)(post('/api/auth/web/me', {}));
    expect(res.status).toBe(200);
    expect(await res.json()).toBeNull();
  });
});
