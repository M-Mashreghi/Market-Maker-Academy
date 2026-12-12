# Static deployment — GitHub Pages (no backend)

The game is a static bundle: `index.html`, hashed JavaScript and CSS, nothing else. It needs no server, database, API or account, so any static host works. GitHub Pages is the documented target.

## How paths work (TASK-0.6)
- **Base path.** `npm run build` produces a relative build (`base: './'`) by default, so the same `dist/` works at a domain root, at a project path such as `https://OWNER.github.io/Market-Maker-Academy/` or from any other folder. To pin an absolute base, set `MMA_BASE_PATH`, for example `MMA_BASE_PATH=/Market-Maker-Academy/ npm run build` (PowerShell: `$env:MMA_BASE_PATH='/Market-Maker-Academy/'; npm run build`). The value must be `./` or an absolute path with leading and trailing slashes; anything else fails the build with a message naming the variable (`config/basePath.ts`). In Git Bash on Windows, set `MSYS_NO_PATHCONV=1` too, or the shell rewrites `/Market-Maker-Academy/` into a Windows path.
- **Routing.** Every screen lives after `#/` (for example `.../Market-Maker-Academy/#/learn`), handled by `src/app/router.ts`. The server only ever receives the path to `index.html`, so a reload or a shared deep link never 404s and no `404.html` redirect trick is needed. Hashes without `#/` (such as the skip link's `#main`) are in-page anchors and do not change the screen.
- **Verified by** `e2e/nested-path.spec.ts`, which serves both the relative build and an `MMA_BASE_PATH=/Market-Maker-Academy/` build under `/Market-Maker-Academy/` with GitHub Pages-like rules (404 outside the folder), checks every asset loads, and reloads a nested hash route.

## Local check
```bash
npm ci
npm run typecheck && npm run lint && npm run test && npm run build
npm run test:e2e
```

## Turning on GitHub Pages (owner steps; not done by any agent)
The workflow `.github/workflows/pages.yml` exists but is **manual only** (`workflow_dispatch`): it never runs on push or on a schedule, and nothing is deployed until the repository owner does both steps below.
1. In the repository on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. **Actions → Deploy to GitHub Pages → Run workflow** on `main`.

The workflow checks out the code without stored credentials, installs with `npm ci` using the Node version in `.nvmrc`, runs typecheck, lint, unit tests and the Playwright tests, then builds with `MMA_BASE_PATH=/<repository name>/` and deploys the `dist/` artifact with the official `actions/upload-pages-artifact` and `actions/deploy-pages` actions. Only the deploy job gets `pages: write` and `id-token: write`; the build job has `contents: read`. A failing gate stops the deploy.

After the first deployment, open the site root, `#/learn` and an unknown route such as `#/nowhere` (it must show the in-app "Page not found"), and reload each.

Later work: TASK-9.1 adds continuous integration on pull requests; TASK-9.2 decides whether deployment becomes automatic on `main`, pins actions to commit SHAs and adds a post-deploy smoke check.

## Zero-cost constraints
The site works without a database, server, CDN API, authentication service or model API. GitHub Pages limits apply; never promise unlimited traffic or uptime.

## Troubleshooting
- **Blank page:** check `MMA_BASE_PATH` and the asset URLs in the network panel; a relative build (unset variable) works from any folder.
- **Refresh 404:** the link is missing `#/`; every in-app link is built with `hrefFor` in `src/app/routes.ts`.
- **Outdated content:** verify the service-worker cache version and update prompt (after TASK-8.4).
- **Blocked Pages deploy:** check Settings → Pages source, Actions permissions, the `github-pages` environment rules and branch protection.
- **Huge JS bundle:** profile dependency sizes and split simulation and UI where relevant.

## External references (verify during implementation)
- Vite static deploy: https://vite.dev/guide/static-deploy.html
- GitHub Pages with custom workflows: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- Playwright CI: https://playwright.dev/docs/ci
