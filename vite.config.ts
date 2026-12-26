/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { BASE_PATH_ENV, resolveBasePath } from './config/basePath.ts';
import { cspPlugin } from './config/csp.ts';
import { serviceWorkerPlugin } from './config/serviceWorker.ts';

// Static, server-free build. `base` is relative by default so the bundle works
// from any sub-path (for example a GitHub Pages project site) without
// configuration; MMA_BASE_PATH pins an absolute base (config/basePath.ts).
export default defineConfig({
  base: resolveBasePath(process.env[BASE_PATH_ENV]),
  plugins: [react(), serviceWorkerPlugin(), cspPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'config/**/*.test.ts'],
    // Engine simulations replay thousands of steps. Alone the slowest take about 30 s;
    // with every file running in parallel on one machine they can take twice that.
    testTimeout: 180_000,
    // On a busy development machine, one worker per core failed to start in time ("Timeout waiting for worker");
    // half the cores is reliable locally. CI runners keep the default.
    maxWorkers: process.env.CI ? undefined : '50%',
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
