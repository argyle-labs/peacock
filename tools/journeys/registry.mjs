import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const repoRoot = join(import.meta.dirname, '..', '..');
export const platforms = ['web-phone', 'ios', 'android'];
export const coveragePlatform = { 'web-phone': 'web', ios: 'ios', android: 'android' };

const readJson = file => JSON.parse(readFileSync(join(repoRoot, file), 'utf8'));

export const loadSteps = () => readJson('journeys/steps.json');
export const loadCoverage = () => readJson('journeys/coverage.json');

export function requiredPlatforms(entry) {
  return platforms.filter(platform => entry?.[coveragePlatform[platform]]?.state === 'spec');
}
