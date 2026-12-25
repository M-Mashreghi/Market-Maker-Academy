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

## Turning on GitHub Pages (owner steps)
The workflow `.github/workflows/pages.yml` (TASK-9.2) runs on every push to `main` and from the Actions tab. Nothing is published until the repository owner:
1. makes the repository public (Settings → General → Danger Zone → Change visibility), since Pages on a free plan serves public repositories only, and
2. sets **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Then the next push to `main`, or **Actions → Deploy to GitHub Pages → Run workflow**, deploys. The site is served at `https://<owner>.github.io/<repository>/`.

## What the workflow does
1. **build**: checks out the code without stored credentials, `npm ci` with the Node version in `.nvmrc`, then typecheck, lint, unit tests and the browser tests (Chromium and the phone suites, including the nested-path test). Builds with `MMA_BASE_PATH=/<repository>/`, serves exactly that `dist/` under the repository path and runs `e2e/deployed.spec.ts` against it. Only then is `dist/` uploaded. Any failure stops the run; nothing is deployed.
2. **deploy**: publishes the uploaded artifact with `actions/deploy-pages`. Only this job has `pages: write` and `id-token: write`.
3. **live-smoke**: runs `e2e/deployed.spec.ts` against the live URL. A failure here means the live site is broken; see Rollback.

`e2e/deployed.spec.ts` checks, for 11 routes (home, play, academy, a lesson, scenarios, exams, daily, progress, settings, a desk and an unknown route): the page loads by deep link and after a reload with no failed request or script error; a round plays; the security policy is present; the service worker has one versioned cache that lists every script and style the page loads; and the manifest is served. Run it against any copy:

```sh
MMA_SITE_URL=https://<owner>.github.io/<repository>/ npx playwright test e2e/deployed.spec.ts --project=chromium
```

Without `MMA_SITE_URL` it is skipped. With it, Playwright starts no local server.

## Updates and caches
Each build has a new cache name (`mma-<hash of the precached files>`). A returning visitor gets the new worker, sees the update notice, and the old cache is deleted once the new worker takes over (docs/OFFLINE.md). Routes use the URL hash, so GitHub Pages never needs a redirect or a 404 fallback.

## Rollback and manual recovery
- **Redeploy a known-good commit:** Actions → Deploy to GitHub Pages → Run workflow, and choose a branch or tag that points to that commit (for example, push a `rollback` branch made with `git branch rollback <good sha>`). Every gate runs again and the old build is published.
- **Revert on main:** `git revert <bad sha>` and push; the push deploys the reverted code through every gate. Prefer this; it keeps history.
- **Re-run:** a failed or cancelled deploy can be re-run from its Actions page; the uploaded artifact is the one that passed the gates.
- **Take the site down:** Settings → Pages → Unpublish site. Visitors who installed the offline copy keep their last version until their browser deletes it; their saved data stays in their browser.
- **Visitors stuck on an old version:** reloading after the update notice is enough. As a last resort, Settings → Delete all data in this browser removes the offline copy too (docs/OFFLINE.md).
- **Workflow itself broken:** run every gate locally (docs/CI.md), build with `MMA_BASE_PATH=/<repository>/ npm run build`, and check the result with `npx vite preview --base /<repository>/` and `e2e/deployed.spec.ts` before pushing a fix.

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
