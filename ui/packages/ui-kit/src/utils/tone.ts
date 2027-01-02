import type { Tone } from '../types';

export const toneColors: Record<Tone, string> = {
  neutral: 'var(--color-text-dim)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
  info: 'var(--color-info)',
  accent: 'var(--color-accent)',
};
