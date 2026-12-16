import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  workers: 4,
  reporter: [['line']],
  outputDir: '/private/tmp/claude-501/-Users-scottkey-code-argyle-labs/269dad7f-b84a-4e19-8672-f044ba6f95ef/scratchpad/pw-out',
  use: { baseURL: 'http://127.0.0.1:12030' },
  projects: [
    { name: 'chromium', testIgnore: /journey-.*\.spec\.ts$/, use: { ...devices['Desktop Chrome'] } },
  ],
});
