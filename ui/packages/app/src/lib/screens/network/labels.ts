import type { Tone } from '@peacock/ui-kit';
import type {
  AnswerState,
  InterfaceState,
  MigrationItemStatus,
  RealizationState,
  StageState,
} from '$lib/proposed/network';

export const realization: Record<RealizationState, { label: string; tone: Tone }> = {
  realized: { label: 'realized', tone: 'success' },
  drift: { label: 'drift', tone: 'warning' },
  pending: { label: 'pending', tone: 'info' },
  failed: { label: 'failed', tone: 'error' },
  unused: { label: 'not used', tone: 'neutral' },
};

export const interfaceState: Record<InterfaceState, { label: string; tone: Tone }> = {
  up: { label: 'up', tone: 'success' },
  down: { label: 'down', tone: 'error' },
  no_carrier: { label: 'no carrier', tone: 'warning' },
};

export const answerState: Record<AnswerState, { label: string; tone: Tone }> = {
  match: { label: 'matches the route', tone: 'success' },
  drift: { label: 'drift', tone: 'warning' },
  nxdomain: { label: 'no record', tone: 'neutral' },
};

export const itemStatus: Record<MigrationItemStatus, { label: string; tone: Tone }> = {
  same: { label: 'same', tone: 'success' },
  mapped: { label: 'mapped', tone: 'info' },
  stays_on_source: { label: 'stays on the source', tone: 'warning' },
};

export const stageTone: Record<StageState, Tone> = {
  done: 'success',
  current: 'accent',
  next: 'neutral',
};
