import type { Plugin } from 'vite';

/**
 * Content security policy for the static build (TASK-8.6.4). A static host
 * such as GitHub Pages cannot set response headers, so the policy ships as a
 * meta tag. Only the production build gets it: the development server injects
 * inline scripts for hot reload. Everything is this site's own files; images
 * may also be data or blob URLs (the share card preview and downloads).
 * `frame-ancestors`, `report-uri` and `sandbox` do not work in a meta tag;
 * docs/SECURITY_AND_PRIVACY.md says what a host with headers should add.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function cspPlugin(): Plugin {
  return {
    name: 'mma-content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' }],
    },
  };
}
