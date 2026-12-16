import type { Target } from '$lib/design/links';
import type {
  BackupTarget,
  DesignActions,
  DesignData,
  Update,
  UserNotification,
} from '$lib/design/types';
import { ADMIN_USER, seed } from './data';

const SETTLE_MS = 1200;

export function createMockDesign(): { data: DesignData; actions: DesignActions; tick: () => void } {
  const data = $state(seed());

  const owner = (id: string) =>
    data.systems.find(s => s.id === id) ?? data.services.find(s => s.id === id);

  const findBackup = (ownerId: string, backupId: string): BackupTarget | undefined =>
    owner(ownerId)?.backups.find(b => b.id === backupId);

  const findUpdate = (ownerId: string, updateId: string): Update | undefined =>
    owner(ownerId)?.updates.find(u => u.id === updateId);

  const notify = (
    user: string,
    title: string,
    body: string,
    target: Target | null,
    severity: UserNotification['severity'] = 'info',
    actionable = false,
  ) => {
    data.notifications.unshift({
      id: crypto.randomUUID(),
      user,
      title,
      body,
      at: 'Just now',
      ageMin: 0,
      read: false,
      target,
      severity,
      actionable,
    });
  };

  const notifyAdmins = (title: string, body: string) => {
    notify(ADMIN_USER, title, body, { kind: 'page', path: '/requests' }, 'warn', true);
  };

  const serviceName = (id: string) => data.services.find(s => s.id === id)?.name ?? id;

  const actions: DesignActions = {
    applyUpdate(ownerId, updateId) {
      const u = findUpdate(ownerId, updateId);
      if (!u) return;
      u.state = 'updating';
      setTimeout(() => {
        u.state = 'done';
      }, SETTLE_MS);
    },
    saveSetting(systemId, key, value) {
      const s = data.systems.find(x => x.id === systemId)?.settings.find(x => x.key === key);
      if (s) s.value = value;
    },
    setChannel(systemId, pluginId, channel) {
      const p = data.systems.find(x => x.id === systemId)?.plugins.find(x => x.id === pluginId);
      if (p) p.channel = channel;
    },
    saveBackup(ownerId, backupId, schedule, retention) {
      const b = findBackup(ownerId, backupId);
      if (!b) return;
      b.schedule = schedule;
      b.retention = retention;
    },
    runBackup(ownerId, backupId) {
      const b = findBackup(ownerId, backupId);
      if (!b) return;
      b.state = 'running';
      setTimeout(() => {
        b.state = 'idle';
        b.status = 'Healthy';
        b.lastRun = 'Just now';
      }, SETTLE_MS);
    },
    scan(serviceId, libraryId) {
      const svc = data.services.find(s => s.id === serviceId);
      if (!svc) return;
      const targets = svc.libraries.filter(l => libraryId === null || l.id === libraryId);
      for (const lib of targets) lib.state = 'scanning';
      setTimeout(() => {
        for (const lib of targets) {
          lib.state = 'idle';
          lib.lastScan = 'Just now';
        }
      }, SETTLE_MS);
    },
    mount(serviceId, mount) {
      const svc = data.services.find(s => s.id === serviceId);
      if (!svc) return;
      svc.mounts.push(mount);
      for (const sys of data.systems) {
        const share = sys.shares.find(sh => sh.id === mount.shareId);
        if (share && !share.tags.includes(svc.name)) share.tags.push(svc.name);
      }
    },
    unmount(serviceId, shareId) {
      const svc = data.services.find(s => s.id === serviceId);
      if (!svc) return;
      svc.mounts = svc.mounts.filter(m => m.shareId !== shareId);
      for (const sys of data.systems) {
        const share = sys.shares.find(sh => sh.id === shareId);
        if (share) share.tags = share.tags.filter(t => t !== svc.name);
      }
    },
    setRunning(serviceId, running) {
      const svc = data.services.find(s => s.id === serviceId);
      if (!svc) return;
      svc.running = running;
      svc.status = running ? 'Healthy' : 'Idle';
      svc.uptime = running ? 'up just now' : 'stopped';
    },
    requestAccess(user, serviceId, note) {
      const mine = (data.myServices[user] ??= []);
      const entry = mine.find(m => m.serviceId === serviceId);
      if (entry) entry.access = 'pending';
      else mine.push({ serviceId, access: 'pending', howTo: [] });
      data.requests.unshift({
        id: crypto.randomUUID(),
        user,
        kind: 'access',
        target: serviceId,
        note,
        at: 'Just now',
        status: 'pending',
      });
      notifyAdmins('Approval needed', `${user} asked for access to ${serviceName(serviceId)}.`);
    },
    requestMediaType(user, mediaType, note) {
      data.requests.unshift({
        id: crypto.randomUUID(),
        user,
        kind: 'media-type',
        target: mediaType,
        note,
        at: 'Just now',
        status: 'pending',
      });
      notifyAdmins('Approval needed', `${user} asked for ${mediaType}.`);
    },
    decide(requestId, approve) {
      const req = data.requests.find(r => r.id === requestId);
      if (!req) return;
      req.status = approve ? 'approved' : 'denied';
      const verdict = approve ? 'approved' : 'declined';
      if (req.kind === 'access') {
        const entry = data.myServices[req.user]?.find(m => m.serviceId === req.target);
        if (entry) entry.access = approve ? 'granted' : 'none';
        notify(
          req.user,
          `Access ${verdict}`,
          `Your request for ${serviceName(req.target)} was ${verdict}.`,
          { kind: 'page', path: '/requests' },
        );
      } else {
        notify(
          req.user,
          `${req.target} ${verdict}`,
          approve
            ? `${req.target} is on its way to your library.`
            : `${req.target} won't be added right now.`,
          { kind: 'page', path: '/requests' },
        );
      }
    },
    markRead(notificationId) {
      const n = data.notifications.find(x => x.id === notificationId);
      if (n) n.read = true;
    },
  };

  let step = 0;
  const tick = () => {
    step += 1;
    for (const svc of data.services) {
      for (const st of svc.streams) st.progress = (st.progress + 1) % 100;
      const first = svc.streams[0];
      if (first && step % 4 === 0) first.mode = first.mode === 'direct' ? 'transcode' : 'direct';
    }
    for (const sys of data.systems) {
      if (sys.usage.cpu === 0) continue;
      sys.usage.cpu = Math.max(1, Math.min(95, sys.usage.cpu + ((step * 7 + sys.name.length) % 9) - 4));
    }
  };

  return { data, actions, tick };
}
