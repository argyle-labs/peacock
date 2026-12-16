import type { Tone } from '@peacock/ui-kit';
import type { Status } from './types';

export const STATUS_TONE: Record<Status, Tone> = {
  Healthy: 'success',
  Warning: 'warning',
  Failed: 'error',
  Info: 'info',
  Idle: 'neutral',
  Planned: 'neutral',
  Unknown: 'neutral',
};

export function usageTone(pct: number): Tone {
  if (pct >= 90) return 'error';
  if (pct >= 75) return 'warning';
  return 'success';
}
