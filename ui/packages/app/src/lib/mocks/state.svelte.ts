import type { Target } from '$lib/design/links';
import type {
  BackupTarget,
  DesignActions,
  DesignData,
  Update,
  UserNotification,
} from '$lib/design/types';
import { ADMIN_ID, seed, service } from './data';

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
    notify(ADMIN_ID, title, body, { kind: 'page', path: '/requests' }, 'warn', true);
  };

  const serviceName = (id: string) => data.services.find(s => s.id === id)?.name ?? id;
  const personName = (id: string) => data.people.find(p => p.id === id)?.name ?? id;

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
      notifyAdmins(
        'Approval needed',
        `${personName(user)} asked for access to ${serviceName(serviceId)}.`,
      );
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
      notifyAdmins('Approval needed', `${personName(user)} asked for ${mediaType}.`);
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
    approvePluginUpdate(systemId, pluginId) {
      const p = data.systems.find(x => x.id === systemId)?.plugins.find(x => x.id === pluginId);
      if (!p?.update) return;
      p.version = p.update;
      p.update = null;
    },
    installPlugin(catalogId, systemId) {
      const entry = data.catalog.find(c => c.id === catalogId);
      const sys = data.systems.find(x => x.id === systemId);
      if (!entry || !sys) return;
      if (!entry.installedOn.includes(systemId)) entry.installedOn.push(systemId);
      if (!sys.plugins.some(p => p.id === entry.id)) {
        sys.plugins.push({
          id: entry.id,
          name: entry.name,
          icon: entry.icon,
          version: '1.0.0',
          channel: 'stable',
          loaded: true,
          tools: 8,
          update: null,
          reason: '',
        });
      }
    },
    setSourceTrusted(sourceId, trusted) {
      const src = data.sources.find(x => x.id === sourceId);
      if (src) src.trusted = trusted;
    },
    invite(name, email, groupId, vpn) {
      data.people.push({
        id: crypto.randomUUID(),
        name,
        email,
        role: 'member',
        status: 'invited',
        groups: groupId ? [groupId] : [],
        lastSeen: 'Never',
      });
      const group = data.groups.find(g => g.id === groupId);
      if (group && vpn) group.vpn = true;
    },
    setPersonStatus(personId, status) {
      const person = data.people.find(x => x.id === personId);
      if (person) person.status = status;
    },
    setGrant(groupId, serviceId, level) {
      const group = data.groups.find(g => g.id === groupId);
      if (!group) return;
      const grant = group.grants.find(g => g.serviceId === serviceId);
      if (grant) grant.level = level;
      else group.grants.push({ serviceId, level, expires: null });
    },
    cancelJob(jobId) {
      const job = data.jobs.find(j => j.id === jobId);
      if (job?.status !== 'running') return;
      job.status = 'cancelled';
      job.when = 'Cancelled just now · rolled back';
    },
    restore(ownerId, backupId, targetId) {
      const name = owner(ownerId)?.name ?? ownerId;
      const target = owner(targetId)?.name ?? targetId;
      const backupName = findBackup(ownerId, backupId)?.name ?? backupId;
      const id = crypto.randomUUID();
      data.jobs.unshift({
        id,
        title: `Restore ${name} (${backupName}) to ${target}`,
        status: 'running',
        when: 'Started just now',
        steps: [
          { title: 'Verify backup checksums', state: 'running' },
          { title: `Stop ${name}`, state: 'waiting' },
          { title: 'Restore files', state: 'waiting' },
          { title: `Start on ${target}`, state: 'waiting' },
        ],
      });
      return id;
    },
    setLight(lightId, on, level) {
      const light = data.home.lights.find(l => l.id === lightId);
      if (!light) return;
      light.on = on;
      light.level = on ? Math.max(level, 1) : 0;
      data.home.activeScene = null;
    },
    runScene(scene) {
      const levels: Record<string, number[]> = {
        'Movie night': [0, 20, 30, 0],
        Relax: [30, 50, 40, 0],
        'Good night': [0, 0, 0, 10],
        'All off': [0, 0, 0, 0],
      };
      const preset = levels[scene] ?? [];
      data.home.lights.forEach((light, i) => {
        const level = preset[i] ?? 0;
        light.level = level;
        light.on = level > 0;
      });
      data.home.activeScene = scene;
    },
    togglePlayback() {
      data.home.playing.paused = !data.home.playing.paused;
    },
    createService(typeId, name, hostId) {
      const type = data.serviceTypes.find(t => t.id === typeId);
      const id = crypto.randomUUID();
      data.services.push(
        service({
          id,
          name,
          app: type?.role ?? typeId,
          icon: type?.icon ?? typeId,
          host: hostId,
          version: '1.0.0',
          usage: { cpu: 1, mem: 3, disk: 10 },
        }),
      );
      notify(ADMIN_ID, 'Service provisioned', `${name} is running.`, { kind: 'service', id });
      return id;
    },
    saveServiceSetting(serviceId, key, value) {
      const s = data.services.find(x => x.id === serviceId)?.settings.find(x => x.key === key);
      if (s) s.value = value;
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
      sys.usage.cpu = Math.max(
        1,
        Math.min(95, sys.usage.cpu + ((step * 7 + sys.name.length) % 9) - 4),
      );
    }
    for (const job of data.jobs) {
      if (job.status !== 'running' || step % 3 !== 0) continue;
      const current = job.steps.findIndex(st => st.state === 'running');
      const at = job.steps[current];
      if (at) at.state = 'done';
      const next = job.steps[current + 1];
      if (next) next.state = 'running';
      else {
        job.status = 'done';
        job.when = 'Finished just now';
      }
    }
    for (const svc of data.services) {
      if (!svc.running) continue;
      const last = svc.logs.at(-1);
      svc.logs.push({
        id: (last?.id ?? 0) + 1,
        at: `12:${String(30 + (step % 30)).padStart(2, '0')}:00`,
        level: 'info',
        text: `${svc.name}: Health check passed`,
      });
      if (svc.logs.length > 40) svc.logs.shift();
      svc.metrics.cpu = [...svc.metrics.cpu.slice(1), svc.usage.cpu];
    }
  };

  return { data, actions, tick };
}
