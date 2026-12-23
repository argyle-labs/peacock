import type { Tone } from '@peacock/ui-kit';
import type { MountHealth } from '$lib/client/types.gen';
import type { ContextKind, SourceState } from '$lib/proposed/storage';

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
