import type {
  MeOk,
  MediaProvider,
  MeshHealthReport,
  MeshInstancesOutput,
  SignupStatus,
} from '../../src/lib/client/types.gen';

export const now = new Date('2026-12-04T12:00:00Z');

export interface Reply {
  status?: number;
  json: unknown;
}
export type OrcaStub = Record<string, (body: unknown) => Reply>;

export interface Session {
  user: MeOk | null;
}

export const operator: MeOk = { role: 'admin', user_id: 'user-1', username: 'operator' };
export const operatorPassword = 'correct horse battery staple';

const signupStatus: SignupStatus = { allowed: false, reason: 'closed' };

const NODE_ID = '0193a6f0-0000-7000-8000-000000000001';
const NAS_ID = '0193a6f0-0000-7000-8000-000000000002';
const MEDIA_ID = '0193a6f0-0000-7000-8000-000000000003';

export const fleetAt = (at: Date): MeshInstancesOutput => ({
  candidates: [],
  inbound_offers: [],
  members: [
    {
      addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.10:12000' }],
      available_versions: [],
      health: 'unknown',
      id: NODE_ID,
      label: 'node-1',
      origin: '',
      peer_id: 'peer-node-1',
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
      id: NAS_ID,
      label: 'nas-1',
      origin: 'http://192.0.2.11:12000',
      peer_id: 'peer-nas-1',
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
      id: MEDIA_ID,
      label: 'attic',
      origin: 'http://192.0.2.12:12000',
      peer_id: 'peer-attic',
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
      hostname: 'workstation-1',
      id: '0193a6f0-0000-7000-8000-000000000004',
      last_seen_at: Math.floor(at.getTime() / 1000) - 3 * 3600,
      peer_id: 'peer-workstation-1',
      port: 12000,
      reason: 'unreachable',
    },
  ],
});

export const fleet = fleetAt(now);

export const mediaProviders: MediaProvider[] = [
  {
    name: 'plex',
    mediaType: 'movies',
    roles: ['served_by'],
    capabilities: [],
    endpoint: 'http://192.0.2.12:32400',
  },
  {
    name: 'plex',
    mediaType: 'tv',
    roles: ['served_by'],
    capabilities: [],
    endpoint: 'http://192.0.2.12:32400',
  },
  {
    name: 'audiobookshelf',
    mediaType: 'audiobooks',
    roles: ['served_by'],
    capabilities: [],
    endpoint: 'http://192.0.2.12:13378',
  },
  {
    name: 'komga',
    mediaType: 'comics',
    roles: ['served_by'],
    capabilities: [],
    endpoint: 'http://192.0.2.12:25600',
  },
  {
    name: 'radarr',
    mediaType: 'movies',
    roles: ['downloaded_by'],
    capabilities: [],
    endpoint: 'http://192.0.2.12:7878',
  },
];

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
    healthOf(at, NODE_ID, 'node-1', 41),
    healthOf(at, NAS_ID, 'nas-1', 91),
    { id: MEDIA_ID, host: 'attic', error: 'connection refused' },
  ],
});

export const fleetHealth = fleetHealthAt(now);

export function orcaHandlers(session: Session, clock: () => Date = () => now): OrcaStub {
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
    '/api/v1/media.list': () => ({ json: { providers: mediaProviders } }),
    '/api/v1/system.health': () => ({ json: fleetHealthAt(clock()) }),
  };
}
