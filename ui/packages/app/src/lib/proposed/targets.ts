import { resolve } from '$app/paths';
import type { Target } from './plan';

const withSystem = (base: string, system: string | null) =>
  system ? `${base}?system=${encodeURIComponent(system)}` : base;

const withId = (base: string, id: string) => `${base}?id=${encodeURIComponent(id)}`;

export const mountHref = (id: string) => withId(resolve('/storage/mount'), id);

export const entityHref = (id: string) => withId(resolve('/network/entity'), id);

export function hrefOf(target: Target): string {
  switch (target.kind) {
    case 'disks':
      return withSystem(resolve('/storage/disks'), target.id);
    case 'mounts':
      return withSystem(resolve('/storage/mounts'), target.id);
    case 'mount':
      return target.id ? mountHref(target.id) : resolve('/storage/mounts');
    case 'replication':
      return resolve('/storage/replication');
    case 'routes':
      return resolve('/network');
    case 'entity':
      return target.id ? entityHref(target.id) : resolve('/network');
    case 'interfaces':
      return withSystem(resolve('/network/interfaces'), target.id);
    case 'router':
      return resolve('/network/router');
    case 'dns':
      return resolve('/network/dns');
  }
}

export function scopedHref(
  path: '/storage' | '/storage/disks' | '/storage/mounts' | '/storage/replication',
  system: string | null,
): string {
  return withSystem(resolve(path), system);
}
