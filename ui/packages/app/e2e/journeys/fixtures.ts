// One set of journey fixtures for every platform: Playwright answers the web
// client from these, and `npm run journeys:mock-server` serves the same
// handlers over HTTPS to the iOS and Android apps. Type-only imports keep this
// file runnable by Node with --experimental-strip-types.
import type {
  MeOk,
  MeshHealthReport,
  MeshInstancesOutput,
  SignupStatus,
} from '../../src/lib/client/types.gen';

export const now = new Date('2026-12-04T12:00:00Z');
export const nowSecs = Math.floor(now.getTime() / 1000);

export type Reply = { status?: number; json: unknown };
export type OrcaMock = Record<string, (body: unknown) => Reply>;

export interface Session {
  user: MeOk | null;
}

export const operator: MeOk = { role: 'admin', user_id: 'user-1', username: 'operator' };
export const operatorPassword = 'correct horse battery staple';

const signupStatus: SignupStatus = { allowed: false, reason: 'closed' };

export const fleet: MeshInstancesOutput = {
  candidates: [],
  inbound_offers: [],
  members: [
    {
      addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.10:12000' }],
      available_versions: [],
      health: 'unknown',
      id: '0193a6f0-0000-7000-8000-000000000001',
      label: 'frigg',
      origin: '',
      peer_id: 'peer-frigg',
      port: 12000,
      reachable_addrs: ['192.0.2.10:12000'],
      role: 'local',
      update_available: false,
      version: '0.2.6-rc.3',
    },
    {
      addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.11:12000' }],
      available_versions: [],
      health: 'up',
      id: '0193a6f0-0000-7000-8000-000000000002',
      label: 'thor',
      origin: 'http://192.0.2.11:12000',
      peer_id: 'peer-thor',
      port: 12000,
      reachable_addrs: ['192.0.2.11:12000'],
      role: 'remote',
      update_available: true,
      update_latest: '0.2.6-rc.3',
      version: '0.2.5',
    },
    {
      addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.12:12000' }],
      available_versions: [],
      health: 'up',
      id: '0193a6f0-0000-7000-8000-000000000003',
      label: 'loki',
      origin: 'http://192.0.2.12:12000',
      peer_id: 'peer-loki',
      port: 12000,
      reachable_addrs: ['192.0.2.12:12000'],
      role: 'remote',
      update_available: false,
      version: '0.2.6-rc.3',
    },
  ],
  stale: [
    {
      addr: '192.0.2.13',
      hostname: 'freyr',
      id: '0193a6f0-0000-7000-8000-000000000004',
      last_seen_at: nowSecs - 3 * 3600,
      peer_id: 'peer-freyr',
      port: 12000,
      reason: 'unreachable',
    },
  ],
};

const healthOf = (id: string, host: string, usedPct: number) => ({
  id,
  host,
  health: {
    checkedAtMs: now.getTime() - 5000,
    daemon: { running: true },
    disk: { availGb: 100 - usedPct, path: '/', totalGb: 100, usedPct },
    displayName: host,
    healthy: true,
    machineId: id,
    version: '0.2.6-rc.3',
  },
});

export const fleetHealth: MeshHealthReport = {
  systems: [
    healthOf(fleet.members[0].id, 'frigg', 41),
    healthOf(fleet.members[1].id, 'thor', 91),
    { id: fleet.members[2].id, host: 'loki', error: 'connection refused' },
  ],
};

export function orcaHandlers(session: Session): OrcaMock {
  return {
    '/api/health': () => ({ json: { ok: true } }),
    '/api/auth/web/me': () =>
      session.user ? { json: session.user } : { status: 401, json: { error: 'not signed in' } },
    '/api/auth/web/signup_status': () => ({ json: signupStatus }),
    '/api/auth/web/signin': body => {
      const { username, password } = body as { username: string; password: string };
      if (username === operator.username && password === operatorPassword) {
        session.user = operator;
        return { json: operator };
      }
      return { status: 401, json: { error: 'invalid username or password' } };
    },
    '/api/auth/web/signout': () => {
      session.user = null;
      return { json: {} };
    },
    '/api/v1/system.list': () => ({ json: fleet }),
    '/api/v1/system.health': () => ({ json: fleetHealth }),
  };
}
