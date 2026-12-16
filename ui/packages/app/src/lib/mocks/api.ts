import type { ActionItem, MeOk, NotificationView, SignupStatus } from '$lib/client/types.gen';
import { targetHref } from '$lib/design/links';
import type { AccessRequest, DesignActions, DesignData, UserNotification } from '$lib/design/types';
import { orcaHandlers, type OrcaMock, type Session } from '../../../e2e/journeys/fixtures';
import { ADMIN_ID, ADMIN_USER, MEMBER_ID, MEMBER_USER } from './data';

export type MockRole = 'super-admin' | 'member' | 'signed-out';

const ROLE_KEY = 'peacock-mock-role';

const USERS: Record<Exclude<MockRole, 'signed-out'>, MeOk> = {
  'super-admin': { role: 'super-admin', user_id: ADMIN_ID, username: ADMIN_USER },
  member: { role: 'member', user_id: MEMBER_ID, username: MEMBER_USER },
};

const session: Session = { user: null };

export function mockRole(): MockRole {
  const stored = localStorage.getItem(ROLE_KEY);
  return stored === 'member' || stored === 'signed-out' ? stored : 'super-admin';
}

export function setMockRole(role: MockRole): void {
  localStorage.setItem(ROLE_KEY, role);
  session.user = role === 'signed-out' ? null : USERS[role];
}

const signupOpen: SignupStatus = { allowed: true, reason: 'open' };

function notificationView(n: UserNotification, now: number): NotificationView {
  const at = now - n.ageMin * 60_000;
  return {
    key: n.id,
    title: n.title,
    body: n.body,
    severity: n.severity,
    audience: 'user',
    source: 'peacock-mock',
    sourceRef: n.target ? targetHref(n.target) : null,
    state: n.read ? 'dismissed' : 'active',
    actionable: n.actionable,
    createdAt: at,
    updatedAt: at,
    userId: n.user,
  };
}

function approvalItem(r: AccessRequest, data: DesignData): ActionItem {
  const who = data.people.find(p => p.id === r.user)?.name ?? r.user;
  const what =
    r.kind === 'access' ? (data.services.find(s => s.id === r.target)?.name ?? r.target) : r.target;
  return {
    id: r.id,
    dedupKey: r.id,
    tool: r.kind === 'access' ? 'access.request' : 'media.request',
    detail: `${who} wants ${what}${r.note ? `: ${r.note}` : ''}`,
    state: r.status === 'pending' ? 'pending' : r.status === 'approved' ? 'completed' : 'dismissed',
    principal: r.user,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    steps: { actionId: r.id } as ActionItem['steps'],
  };
}

export function createMockFetch(
  data: DesignData,
  act: DesignActions,
): (input: Request) => Promise<Response> {
  setMockRole(mockRole());

  const handlers: OrcaMock = {
    ...orcaHandlers(session, () => new Date()),
    '/api/auth/web/me': () => ({ json: session.user }),
    '/api/auth/web/signup_status': () => ({ json: signupOpen }),
    '/api/auth/web/signin': body => {
      const { username } = body as { username: string };
      setMockRole(username === MEMBER_USER ? 'member' : 'super-admin');
      return { json: session.user };
    },
    '/api/auth/web/signup': () => {
      setMockRole('member');
      return { json: session.user };
    },
    '/api/auth/web/signout': () => {
      setMockRole('signed-out');
      return { json: {} };
    },
    '/api/v1/notify.list': body => {
      const { state } = (body ?? {}) as { state?: string | null };
      const now = Date.now();
      const notifications = data.notifications
        .filter(n => n.user === session.user?.user_id)
        .map(n => notificationView(n, now))
        .filter(n => !state || n.state === state);
      return { json: { notifications, total: notifications.length } };
    },
    '/api/v1/action.list': body => {
      if (session.user?.role !== 'super-admin')
        return { status: 403, json: { error: 'admin only' } };
      const { state } = (body ?? {}) as { state?: string | null };
      const items = data.requests
        .map(r => approvalItem(r, data))
        .filter(i => !state || state === 'all' || i.state === state);
      return { json: { items } };
    },
    '/api/v1/action.complete': body => {
      const { id } = (body ?? {}) as { id?: string };
      const request = data.requests.find(r => r.id === id);
      if (!request) return { status: 404, json: { error: `no action ${String(id)}` } };
      act.decide(request.id, true);
      return { json: { item: approvalItem(request, data) } };
    },
    '/api/v1/action.dismiss': body => {
      const { id } = (body ?? {}) as { id?: string };
      const request = data.requests.find(r => r.id === id);
      if (!request) return { status: 404, json: { error: `no action ${String(id)}` } };
      act.decide(request.id, false);
      return { json: { dismissed: true } };
    },
    '/api/v1/notify.update': body => {
      const { key, action } = (body ?? {}) as { key?: string | null; action?: string | null };
      const found = data.notifications.find(n => n.id === key);
      if (!found) return { json: { notification: null } };
      if (action === 'dismiss' || action === 'suppress') act.markRead(found.id);
      return { json: { notification: notificationView(found, Date.now()) } };
    },
  };

  return async (input: Request) => {
    const path = new URL(input.url).pathname;
    const handler = handlers[path];
    const text = input.method === 'GET' ? '' : await input.text();
    const reply = handler
      ? handler(text ? JSON.parse(text) : undefined)
      : { status: 404, json: { error: `no mock for ${path}` } };
    return new Response(JSON.stringify(reply.json), {
      status: reply.status ?? 200,
      headers: { 'content-type': 'application/json' },
    });
  };
}
