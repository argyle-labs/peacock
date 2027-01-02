// One set of journey fixtures for every platform: Playwright answers the web
// client from these, and `npm run journeys:mock-server` serves the same
// handlers over HTTPS to the iOS and Android apps. Type-only imports keep this
// file runnable by Node with --experimental-strip-types.
import type {
  Error as OrcaError,
  OrcaSession,
  PageForTaggedForMeshInstance,
  SessionsCreateResponse,
  SessionsDeleteResponse,
  SignupStatus,
  TaggedForMeshInstance,
} from '../../src/lib/client/types.gen';
import type { ViewsDocument } from '../../src/lib/views/document';

// The web journeys freeze the browser clock at `now`; the mock server passes
// the real time instead, so relative times ("last seen 3h ago") read the same
// on every run.
export const now = new Date('2026-12-04T12:00:00Z');

export interface Reply {
  status?: number;
  json: unknown;
}
export type OrcaMock = Record<string, (body: unknown, method: string) => Reply>;

export interface Session {
  user: OrcaSession | null;
}

export const operator: OrcaSession = {
  kind: 'web',
  role: 'admin',
  userId: 'user-1',
  username: 'operator',
};
export const operatorPassword = 'correct horse battery staple';

const signupStatus: SignupStatus = { allowed: false, reason: 'closed' };

const refusal = (message: string): OrcaError => ({ code: 'unauthorized', message });

const member = (
  host: number,
  label: string,
  row: Partial<TaggedForMeshInstance>,
): TaggedForMeshInstance => ({
  addresses: [{ kind: 'lan', kind_label: 'LAN', value: `192.0.2.${host}:12000` }],
  available_versions: [],
  health: 'up',
  id: `0193a6f0-0000-7000-8000-0000000000${host}`,
  label,
  mesh: '0193a6f0-0000-7000-8000-000000000001',
  origin: `http://192.0.2.${host}:12000`,
  peer_id: `peer-${label}`,
  port: 12000,
  reachable_addrs: [`192.0.2.${host}:12000`],
  role: 'system',
  state: 'up',
  update_available: false,
  version: '0.2.6-rc.3',
  ...row,
});

export const fleetAt = (at: Date): PageForTaggedForMeshInstance => ({
  items: [
    member(10, 'frigg', { origin: '', role: 'local' }),
    member(11, 'thor', { update_available: true, update_latest: '0.2.6-rc.3', version: '0.2.5' }),
    member(12, 'loki', { error: 'connection refused', health: 'down', state: 'unreachable' }),
    member(13, 'freyr', {
      health: 'unknown',
      last_seen_at: new Date(at.getTime() - 3 * 3600 * 1000).toISOString(),
      state: 'stale',
      version: null,
    }),
  ],
});

export const views: ViewsDocument = {
  version: 1,
  nav: [{ name: 'systems', title: 'Systems', resources: ['systems'] }],
  views: {
    systems: {
      version: 1,
      resource: 'systems',
      path: '/v1/systems',
      label: 'System',
      plural: 'Systems',
      description: 'Every orca system in this mesh.',
      icon: 'systems',
      nav: true,
      group: 'systems',
      order: 1,
      singleton: false,
      primary: 'label',
      columns: [
        { key: 'label', title: 'Label', widget: 'text', priority: 0, sortable: false },
        { key: 'state', title: 'State', widget: 'select', priority: 1, sortable: false },
        { key: 'version', title: 'Version', widget: 'text', priority: 2, sortable: false },
        {
          key: 'last_seen_at',
          title: 'Last Seen At',
          widget: 'timestamp',
          priority: 3,
          sortable: false,
        },
      ],
      sections: [
        {
          name: 'summary',
          title: 'Summary',
          fields: [
            { key: 'label', title: 'Label', widget: 'text' },
            { key: 'state', title: 'State', widget: 'select' },
            { key: 'version', title: 'Version', widget: 'text' },
          ],
        },
      ],
      verbs: { list: { role: 'any' }, get: { role: 'any' } },
      actions: [],
      related: [],
      status: {
        field: 'state',
        severities: {
          up: 'ok',
          asleep: 'info',
          busy: 'info',
          unreachable: 'critical',
          stale: 'warning',
        },
      },
    },
  },
};

export function orcaHandlers(session: Session, clock: () => Date = () => now): OrcaMock {
  return {
    '/api/health': () => ({ json: { ok: true } }),
    '/v1/sessions/current': (_, method) => {
      if (method === 'DELETE') {
        session.user = null;
        return { json: { kind: 'applied', value: operator } satisfies SessionsDeleteResponse };
      }
      return session.user
        ? { json: session.user }
        : { status: 401, json: refusal('not signed in') };
    },
    '/v1/sessions': body => {
      const { username, password } = body as { username: string; password: string };
      if (username === operator.username && password === operatorPassword) {
        session.user = operator;
        return { json: { kind: 'applied', value: operator } satisfies SessionsCreateResponse };
      }
      return { status: 401, json: refusal('invalid username or password') };
    },
    '/v1/signup': () => ({ json: signupStatus }),
    '/v1/views': () => ({ json: views }),
    '/v1/systems': () => ({ json: fleetAt(clock()) }),
  };
}
