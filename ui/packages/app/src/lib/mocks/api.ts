import type { MeOk, NotificationView, SignupStatus } from '$lib/client/types.gen';
import { targetHref } from '$lib/design/links';
import type { DesignActions, DesignData, UserNotification } from '$lib/design/types';
import { orcaHandlers, type OrcaMock, type Session } from '../../../e2e/journeys/fixtures';
import { ADMIN_USER, MEMBER_USER } from './data';

export type MockRole = 'super-admin' | 'member' | 'signed-out';

const ROLE_KEY = 'peacock-mock-role';

const USERS: Record<Exclude<MockRole, 'signed-out'>, MeOk> = {
  'super-admin': { role: 'super-admin', user_id: ADMIN_USER, username: ADMIN_USER },
  member: { role: 'member', user_id: MEMBER_USER, username: MEMBER_USER },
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
        .filter(n => n.user === session.user?.username)
        .map(n => notificationView(n, now))
        .filter(n => !state || n.state === state);
      return { json: { notifications, total: notifications.length } };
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
