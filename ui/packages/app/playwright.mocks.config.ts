import { defineConfig, devices } from '@playwright/test';

const PORT = 12032;

export default defineConfig({
  testDir: './e2e-mocks',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${String(PORT)}` },
  webServer: {
    command: `vite --port ${String(PORT)} --strictPort`,
    env: { PUBLIC_PEACOCK_MOCKS: '1' },
    port: PORT,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
