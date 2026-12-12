# Static deployment — GitHub Pages (no backend)

## Prerequisites
- Repository with built React/Vite app and working `npm run build` (created during Task 0.2).
- GitHub Pages enabled by the repository owner; deployment via GitHub Actions only when authorized.
- GitHub Pages repository URL has shape `https://OWNER.github.io/REPOSITORY/` unless using custom domain/root site.

## Build and path semantics
```bash
npm ci
npm run typecheck && npm run lint && npm run test && npm run build
```
Set `base: '/REPOSITORY/'` in Vite for project pages or derive it safely from repository metadata at build time; root site/custom domain uses `/`. Use HashRouter for internal links such as `/#/play`. Test built `dist` assets and deep-linked refresh.

## Recommended GitHub Actions steps (to implement Phase 9)
1. Checkout with minimum permissions.
2. Setup Node LTS (pin supported version in project metadata).
3. `npm ci`, all checks and Playwright smoke; fail workflow if a gate fails.
4. Build static `dist/` artifact.
5. Upload artifact using official GitHub Pages Actions and deploy with correct permissions.
6. Smoke test deployed root, scenario and challenge URLs; link demo at top of README.

## Zero-cost constraints
Site should work without a database, server, CDN API, authentication service or model API. GitHub Pages constraints apply; never promise unlimited traffic or uptime.

## Troubleshooting
- **Blank page:** inspect Vite `base` and assets' network paths.
- **Refresh 404:** ensure HashRouter and non-server deep links.
- **Outdated content:** verify service-worker cache version and update prompt.
- **Blocked Pages build:** check owner settings, Actions permissions, artifact upload, branch protection.
- **Huge JS bundle:** profile dependency sizes and chunk simulation/UI where relevant.

## External references (verify during implementation)
- Vite static deploy: https://vite.dev/guide/static-deploy.html
- Playwright CI: https://playwright.dev/docs/ci
- Claude Code instructions: https://code.claude.com/docs/en/overview
