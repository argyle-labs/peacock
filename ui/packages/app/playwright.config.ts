import { defineConfig, devices } from '@playwright/test';
import { WEB_PHONE_VIEWPORT } from '../../../tools/journeys/compare.mjs';

const journeys = /journey-.*\.spec\.ts$/;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'playwright-report/results.json' }],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: 'http://localhost:12004',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: journeys,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Story journeys on a phone: the viewport is the shared capture canvas
      // below the status bar, so web captures line up with iOS and Android.
      // PLAYWRIGHT_CHANNEL=chrome runs them on an installed Google Chrome.
      name: 'journeys-phone',
      testMatch: journeys,
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PLAYWRIGHT_CHANNEL,
        viewport: WEB_PHONE_VIEWPORT,
        deviceScaleFactor: 1,
        hasTouch: true,
        colorScheme: 'light',
      },
    },
  ],
  webServer: {
    command: 'npm run dev',
    port: 12004,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
