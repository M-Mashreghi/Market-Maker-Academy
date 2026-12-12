import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const corePurity = {
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        { group: ['react', 'react-dom', 'react/*', 'react-dom/*'], message: 'src/core must not depend on React.' },
        { group: ['**/app/**', '**/features/**', '**/shared/**', '**/styles/**', '**/content/**'], message: 'src/core must not import UI or app layers.' },
        { group: ['node:*', 'fs', 'path', 'crypto', 'os'], message: 'src/core must run in any JS runtime without Node built-ins.' },
      ],
    },
  ],
  'no-restricted-properties': [
    'error',
    { object: 'Math', property: 'random', message: 'Use the seeded core PRNG (ADR-0007).' },
    { object: 'Date', property: 'now', message: 'Use virtual time, never the wall clock.' },
    { object: 'performance', property: 'now', message: 'Use virtual time, never the wall clock.' },
  ],
  'no-restricted-globals': [
    'error',
    ...['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'XMLHttpRequest', 'WebSocket', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'Date'].map((name) => ({
      name,
      message: `src/core must stay pure and deterministic: '${name}' is not allowed.`,
    })),
  ],
  'no-eval': 'error',
  'no-new-func': 'error',
};

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-eval': 'error',
      'no-new-func': 'error',
    },
  },
  {
    files: ['src/core/**/*.ts'],
    ignores: ['src/core/**/*.test.ts'],
    languageOptions: { globals: {} },
    rules: corePurity,
  },
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**/*.ts', 'config/**/*.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
);
