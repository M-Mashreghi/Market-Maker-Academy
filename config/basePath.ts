/**
 * Build-time base path for the static bundle (TASK-0.6.1).
 *
 * The default is the relative base `./`: the same `dist/` then works at the
 * domain root, at a GitHub Pages project path such as `/Market-Maker-Academy/`
 * or from any other sub-path, because routes live in the URL hash and never
 * need server rewrites. A deployment can still pin an absolute base with the
 * `MMA_BASE_PATH` environment variable, for example
 * `MMA_BASE_PATH=/Market-Maker-Academy/ npm run build`.
 */

export const BASE_PATH_ENV = 'MMA_BASE_PATH';
export const DEFAULT_BASE_PATH = './';

/** One or more URL-safe path segments between slashes, or a single `/`. */
const ABSOLUTE_BASE = /^\/(?:[A-Za-z0-9._-]+\/)*$/;

/**
 * Resolve the Vite `base` from an environment value. Empty or missing values
 * give the relative default. Anything that is not `./` or an absolute path of
 * URL-safe segments with leading and trailing slashes is rejected with a
 * message that names the variable, so a misconfigured deploy fails at build
 * time instead of shipping a blank page.
 */
export function resolveBasePath(raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  if (value === '' || value === DEFAULT_BASE_PATH) return DEFAULT_BASE_PATH;
  if (!ABSOLUTE_BASE.test(value) || value.split('/').some((s) => s === '.' || s === '..')) {
    throw new Error(
      `${BASE_PATH_ENV} must be "./" or an absolute path with leading and trailing slashes such as "/Market-Maker-Academy/"; got ${JSON.stringify(value)}.`,
    );
  }
  return value;
}
