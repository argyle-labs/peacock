import type { Tone } from '@peacock/ui-kit';
import type { MountHealth } from '$lib/client/types.gen';
import type {
  ContextKind,
  MountEventKind,
  ReplicationState,
  SourceState,
  StoragePlatform,
} from '$lib/proposed/storage';

export const mountHealth: Record<MountHealth, { label: string; tone: Tone }> = {
  ok: { label: 'mounted', tone: 'success' },
  stale: { label: 'stale', tone: 'error' },
  missing: { label: 'missing', tone: 'error' },
  timeout: { label: 'timed out', tone: 'warning' },
  error: { label: 'error', tone: 'error' },
  write_denied: { label: 'writes denied', tone: 'warning' },
  unknown: { label: 'unknown', tone: 'neutral' },
};

export const sourceState: Record<SourceState, { label: string; tone: Tone }> = {
  active: { label: 'active', tone: 'success' },
  standby: { label: 'standby', tone: 'neutral' },
  down: { label: 'down', tone: 'error' },
  disabled: { label: 'disabled', tone: 'neutral' },
};

export const contextKind: Record<ContextKind, string> = {
  host: 'Host',
  lxc: 'LXC',
  docker: 'Docker',
  vm: 'VM',
};

export const platforms: Record<StoragePlatform, string> = {
  unraid: 'Unraid',
  proxmox: 'Proxmox',
  linux: 'Linux',
};

export const replicationState: Record<ReplicationState, { label: string; tone: Tone }> = {
  in_sync: { label: 'in sync', tone: 'success' },
  syncing: { label: 'syncing', tone: 'info' },
  behind: { label: 'behind', tone: 'warning' },
  stalled: { label: 'stalled', tone: 'error' },
  paused: { label: 'paused', tone: 'neutral' },
  error: { label: 'error', tone: 'error' },
  conflicts: { label: 'conflicts', tone: 'warning' },
};

export const mountEvent: Record<MountEventKind, { label: string; tone: Tone }> = {
  failover: { label: 'failover', tone: 'warning' },
  failback: { label: 'failback', tone: 'success' },
  failback_pending: { label: 'failback waiting', tone: 'info' },
  remount: { label: 'remount', tone: 'info' },
  write_denied: { label: 'writes denied', tone: 'warning' },
  repaired: { label: 'repaired', tone: 'success' },
  reordered: { label: 'ranked', tone: 'accent' },
};
