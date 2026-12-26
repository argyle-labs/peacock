import { resolve } from '$app/paths';
import type { Target, Uuid } from './plan';

type ScopedPath =
  | '/storage'
  | '/storage/disks'
  | '/storage/mounts'
  | '/storage/replication';

export function scopedHref(path: ScopedPath, systemId: Uuid | null): string {
  const base = resolve(path);
  return systemId ? `${base}?system=${encodeURIComponent(systemId)}` : base;
}

export const mountHref = (id: Uuid) => resolve('/storage/mounts/[id]', { id });

export const entityHref = (id: Uuid) => resolve('/network/entities/[id]', { id });

export const serviceHref = (id: Uuid) => resolve('/services/[id]', { id });

export const logsHref = (id: Uuid) => resolve('/logs/[id]', { id });

export const workloadHref = (id: Uuid) => resolve('/workloads/[id]', { id });

export const pluginHref = (name: string) => resolve('/plugins/[id]', { id: name });

export function hrefOf(target: Target): string {
  const { id } = target;
  switch (target.kind) {
    case 'storage':
      return scopedHref('/storage', id);
    case 'disks':
      return scopedHref('/storage/disks', id);
    case 'mounts':
      return scopedHref('/storage/mounts', id);
    case 'mount':
      return id ? mountHref(id) : resolve('/storage/mounts');
    case 'replication':
      return id ? `${resolve('/storage/replication')}#pair-${id}` : resolve('/storage/replication');
    case 'routes':
      return resolve('/network');
    case 'entity':
      return id ? entityHref(id) : resolve('/network');
    case 'service':
      return id ? serviceHref(id) : resolve('/services');
    case 'services':
      return resolve('/services');
    case 'logs':
      return id ? logsHref(id) : resolve('/');
    case 'topology':
      return id ? `${resolve('/topology')}?filter=${encodeURIComponent(id)}` : resolve('/topology');
    case 'workloads':
      return id
        ? `${resolve('/workloads')}?system=${encodeURIComponent(id)}`
        : resolve('/workloads');
    case 'workload':
      return id ? workloadHref(id) : resolve('/workloads');
    case 'backups':
      return resolve('/backups');
    case 'users':
      return resolve('/users');
    case 'media':
      return resolve('/libraries');
    case 'downloads':
      return resolve('/downloads');
    case 'notifications':
      return resolve('/notifications');
    case 'secrets':
      return resolve('/secrets');
    case 'plugins':
      return resolve('/plugins');
    case 'plugin':
      return target.name ? pluginHref(target.name) : resolve('/plugins');
    case 'rollouts':
      return resolve('/rollouts');
    case 'changes':
      return resolve('/changes');
    case 'systems':
      return resolve('/systems');
    case 'actions':
      return resolve('/actions');
    case 'releases':
      return resolve('/releases');
    case 'home':
      return resolve('/');
    case 'apps':
      return resolve('/apps');
  }
}
