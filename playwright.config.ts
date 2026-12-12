import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Smoke tests run against the production build served locally by `vite preview`.
// No external network is used: e2e/smoke.spec.ts fails on any non-local request.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Each worker is a separate Chromium. Locally, eight parallel browsers on a
  // machine with little free memory got killed mid-test ("session closed"),
  // so local runs use at most four; CI keeps Playwright's default.
  workers: process.env.CI ? undefined : 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
