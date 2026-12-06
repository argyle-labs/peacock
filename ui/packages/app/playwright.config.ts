import { defineConfig, devices } from '@playwright/test';
import { WEB_DESKTOP_VIEWPORT, WEB_PHONE_VIEWPORT } from '../../../tools/journeys/compare.mjs';
import manifest from '../../../docs/journeys/platform.json' with { type: 'json' };

const journeys = /journey-.*\.spec\.ts$/;
const viewports = { mobile: WEB_PHONE_VIEWPORT, desktop: WEB_DESKTOP_VIEWPORT };

// Story journeys run once per theme × viewport in docs/journeys/platform.json.
// The mobile viewport is the shared capture canvas below the status bar, so
// web captures line up with iOS and Android. PLAYWRIGHT_CHANNEL=chrome runs
// them on an installed Google Chrome.
const journeyProjects = manifest.themes.flatMap(theme =>
  manifest.viewports.map(viewport => ({
    name: `journeys-${theme}-${viewport}`,
    testMatch: journeys,
    metadata: { theme, viewport },
    use: {
      ...devices['Desktop Chrome'],
      channel: process.env.PLAYWRIGHT_CHANNEL,
      viewport: viewports[viewport as keyof typeof viewports],
      deviceScaleFactor: 1,
      hasTouch: viewport === 'mobile',
      colorScheme: theme as 'light' | 'dark',
    },
  })),
);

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
    ...journeyProjects,
  ],
  webServer: {
    command: 'npm run dev',
    port: 12004,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
