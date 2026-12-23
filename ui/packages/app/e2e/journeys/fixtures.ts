// One set of journey fixtures for every platform: Playwright answers the web
// client from these, and `npm run journeys:mock-server` serves the same
// handlers over HTTPS to the iOS and Android apps. Type-only imports keep this
// file runnable by Node with --experimental-strip-types.
import type {
  ExecutionPlan,
  MeOk,
  MeshHealthReport,
  MeshInstancesOutput,
  SignupStatus,
  SystemPowerWakeResponse,
} from '../../src/lib/client/types.gen';

// The web journeys freeze the browser clock at `now`; the mock server passes
// the real time instead, so relative times ("last seen 3h ago") read the same
// on every run.
export const now = new Date('2026-12-04T12:00:00Z');

export interface Reply {
  status?: number;
  json: unknown;
}
export type OrcaMock = Record<string, (body: unknown, query: URLSearchParams) => Reply>;

export interface Session {
  user: MeOk | null;
}

export const operator: MeOk = { role: 'admin', user_id: 'user-1', username: 'operator' };
export const operatorPassword = 'correct horse battery staple';
export const viewer: MeOk = { role: 'read', user_id: 'user-2', username: 'viewer' };

const signupStatus: SignupStatus = { allowed: false, reason: 'closed' };

const FRIGG_ID = '0193a6f0-0000-7000-8000-000000000001';
const THOR_ID = '0193a6f0-0000-7000-8000-000000000002';
const LOKI_ID = '0193a6f0-0000-7000-8000-000000000003';

export const fleetAt = (at: Date): MeshInstancesOutput => ({
  candidates: [],
  inbound_offers: [],
  members: [
    {
      addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.10:12000' }],
      available_versions: [],
      health: 'unknown',
      id: FRIGG_ID,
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
      id: THOR_ID,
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
      id: LOKI_ID,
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
      last_seen_at: Math.floor(at.getTime() / 1000) - 3 * 3600,
      peer_id: 'peer-freyr',
      port: 12000,
      reason: 'unreachable',
    },
  ],
});

export const fleet = fleetAt(now);
export const thorId = THOR_ID;

const wakePlan: ExecutionPlan = {
  dryRun: true,
  tool: 'system.power.wake',
  summary: 'Wake thor with a Wake-on-LAN packet',
  changes: [{ target: 'thor', action: 'wake', detail: 'magic packet to 3c:7c:3f:00:00:02' }],
  detailed: true,
  inputs: { id: THOR_ID },
  howToExecute: 'Call system.power.wake again without dryRun',
};

const wakeApplied: SystemPowerWakeResponse = {
  id: THOR_ID,
  macs: ['3c:7c:3f:00:00:02'],
  sentTo: ['192.0.2.255'],
};

const healthOf = (at: Date, id: string, host: string, usedPct: number) => ({
  id,
  host,
  health: {
    checkedAtMs: at.getTime() - 5000,
    daemon: { running: true },
    disk: { availGb: 100 - usedPct, path: '/', totalGb: 100, usedPct },
    displayName: host,
    healthy: true,
    machineId: id,
    version: '0.2.6-rc.3',
  },
});

export const fleetHealthAt = (at: Date): MeshHealthReport => ({
  systems: [
    healthOf(at, FRIGG_ID, 'frigg', 41),
    healthOf(at, THOR_ID, 'thor', 91),
    { id: LOKI_ID, host: 'loki', error: 'connection refused' },
  ],
});

export const fleetHealth = fleetHealthAt(now);

export function orcaHandlers(session: Session, clock: () => Date = () => now): OrcaMock {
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
    '/api/v1/system.list': () => ({ json: fleetAt(clock()) }),
    '/api/v1/system.health': () => ({ json: fleetHealthAt(clock()) }),
    '/api/v1/system.power.wake': (_body, query) => ({
      json: query.get('dryRun') === 'true' ? wakePlan : wakeApplied,
    }),
  };
}
