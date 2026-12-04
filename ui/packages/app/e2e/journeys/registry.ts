import steps from '../../../../../journeys/steps.json' with { type: 'json' };

export { CANVAS, MASK, WEB_PHONE_VIEWPORT } from '../../../../../tools/journeys/compare.mjs';

export interface CaptureSteps {
  flow: string;
  steps: string[];
  ignored?: Record<string, { top: number; height: number; left?: number; width?: number }[]>;
}

export const captureSteps: Record<string, CaptureSteps> = steps;
