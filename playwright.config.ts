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
    // TASK-9.1.2: CI keeps a screenshot of every failing test as an artifact.
    screenshot: 'only-on-failure',
  },
  // Visual baselines are per platform; a platform without one records it on first run (TASK-8.7.4).
  updateSnapshots: 'missing',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  // TASK-8.7: `npm run test:e2e` runs every suite in Chromium plus the phone suites;
  // `npm run test:e2e:browsers` runs every suite in Firefox and WebKit. The release gate runs both.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /touch\.spec\.ts/ },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] }, testMatch: /touch\.spec\.ts/ },
    { name: 'phone-webkit', use: { ...devices['iPhone 14'] }, testMatch: /touch\.spec\.ts/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /(touch|visual)\.spec\.ts/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /(touch|visual)\.spec\.ts/ },
  ],
  // A deployed-site smoke (MMA_SITE_URL, e2e/deployed.spec.ts) tests that site and starts no local server.
  webServer: process.env.MMA_SITE_URL ? undefined : {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
