import type {
  MeshInstancesOutput,
  MeshSnapshotOutput,
  NotificationView,
  PluginListRow,
} from '$lib/client/types.gen';
import { mediaList, notifyList, notifyUpdate, pluginList, systemList } from '$lib/client/sdk.gen';
import { unwrap } from '$lib/stores/runTool';
import { createPoller } from '$lib/utils/polling';
import { emptyDesign, noActions, provideDesign } from './source.svelte';
import type { Target } from './links';
import { toLauncherApps } from './launcher';
import { toTopology } from './topology';
import type { CatalogPlugin, DesignActions, DesignData, UserNotification } from './types';

const POLL_MS = 30_000;
const PAGE_PATHS = new Set<string>([
  '/',
  '/media',
  '/requests',
  '/network',
  '/dashboard',
  '/topology',
  '/plugins',
  '/people',
  '/backups',
  '/jobs',
  '/kiosk',
  '/setup',
  '/services/new',
]);

function isSnapshot(out: unknown): out is MeshSnapshotOutput {
  return typeof out === 'object' && out !== null && 'cluster_membership' in out;
}

function targetOf(ref: string | null | undefined): Target | null {
  if (!ref) return null;
  const system = /^\/systems\/([^/]+)$/.exec(ref);
  if (system?.[1]) return { kind: 'system', id: system[1] };
  const service = /^\/services\/([^/]+)$/.exec(ref);
  if (service?.[1]) return { kind: 'service', id: service[1] };
  return PAGE_PATHS.has(ref)
    ? { kind: 'page', path: ref as Extract<Target, { kind: 'page' }>['path'] }
    : null;
}

function severityOf(severity: string): UserNotification['severity'] {
  if (severity === 'error' || severity === 'critical') return 'error';
  return severity === 'warn' ? 'warn' : 'info';
}

export function toNotification(v: NotificationView, userId: string, now: number): UserNotification {
  const ageMin = Math.max(0, Math.round((now - v.createdAt) / 60_000));
  return {
    id: v.key,
    user: v.userId ?? userId,
    title: v.title,
    body: v.body ?? '',
    at: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
      v.createdAt,
    ),
    read: v.state !== 'active',
    target: targetOf(v.sourceRef),
    severity: severityOf(v.severity),
    ageMin,
    actionable: v.actionable,
  };
}

export function toCatalog(row: PluginListRow, localId: string | null): CatalogPlugin {
  return {
    id: row.name,
    name: row.name,
    icon: row.name,
    summary: row.catalog?.targetSoftware ?? '',
    source: row.sideloaded ? 'sideloaded' : 'orca plugins',
    unsigned: row.sideloaded,
    installedOn: row.installedVersion && localId ? [localId] : [],
  };
}

function isInstances(out: unknown): out is MeshInstancesOutput {
  return typeof out === 'object' && out !== null && 'members' in out;
}

export function startOrcaDesign(userId: string, admin: boolean): () => void {
  const data = $state<DesignData>(emptyDesign());
  let latest = 0;

  async function load() {
    const ticket = ++latest;
    const [systems, snapshot] = await Promise.allSettled([
      unwrap(systemList({ body: { instances: true } })),
      unwrap(systemList({ body: { snapshot: true } })),
    ]);
    const [notes, plugins, media] = await Promise.allSettled([
      unwrap(notifyList({ body: { limit: 100 } })),
      unwrap(pluginList({ body: { limit: 200 } })),
      admin
        ? unwrap(mediaList({ body: { role: 'served_by', limit: 200 } }))
        : Promise.resolve({ providers: [] }),
    ]);
    if (ticket !== latest) return;
    const now = Date.now();
    if (systems.status === 'fulfilled' && isInstances(systems.value)) {
      const facts =
        snapshot.status === 'fulfilled' && isSnapshot(snapshot.value) ? snapshot.value : null;
      data.systems = toTopology(systems.value.members, facts);
    }
    if (notes.status === 'fulfilled') {
      data.notifications = notes.value.notifications.map(n => toNotification(n, userId, now));
    }
    if (media.status === 'fulfilled') data.apps = toLauncherApps(media.value.providers);
    if (plugins.status === 'fulfilled') {
      const local = data.systems[0]?.id ?? null;
      data.catalog = plugins.value.plugins.map(p => toCatalog(p, local));
    }
    provideDesign(data, live);
  }

  const live: DesignActions = {
    ...noActions(),
    markRead(notificationId) {
      void unwrap(notifyUpdate({ body: { action: 'dismiss', key: notificationId } })).then(load);
    },
  };

  provideDesign(data, live);
  const poller = createPoller({ fn: load, intervalMs: POLL_MS });
  poller.start();
  return () => {
    poller.stop();
    provideDesign(emptyDesign(), noActions());
  };
}
