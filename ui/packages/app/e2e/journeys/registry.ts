import steps from '../../../../../journeys/steps.json' with { type: 'json' };

export { CANVAS, MASK, WEB_PHONE_VIEWPORT } from '../../../../../tools/journeys/compare.mjs';

export interface CaptureSteps {
  flow: string;
  steps: string[];
  content: Record<string, { must: string[] }>;
  aliases?: Record<string, string>;
  ignored?: Record<string, { top: number; height: number; left?: number; width?: number }[]>;
}

export const captureSteps: Record<string, CaptureSteps> = steps;
