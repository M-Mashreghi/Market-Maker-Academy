/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static, server-free build. `base` is relative so the bundle works from any
// sub-path (for example a GitHub Pages project site) without configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Engine simulations replay thousands of steps; under full-suite load some take over 5 s.
    testTimeout: 60_000,
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
