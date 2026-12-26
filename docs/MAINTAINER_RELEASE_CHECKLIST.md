# Maintainer release and upgrade checklist

TASK-9.6.6. For each release after 1.0.0. Tags and GitHub release pages are created only by, or with the approval of, the repository owner.

## Before

- [ ] Decide the version from [VERSIONING.md](./VERSIONING.md): patch, minor or major. If saved runs, links, backups or progress would stop working, it is major.
- [ ] If the engine changed: bump `ENGINE_VERSION`, update golden fixtures on purpose (`UPDATE_GOLDEN=1`), and say why in the commit.
- [ ] If a scenario's engine-read fields changed: bump its `version`; never reuse an id or rename a released `modeId`.
- [ ] Update `package.json` and `package-lock.json` `version`, and `src/app/version.ts` (a test keeps them equal).
- [ ] Add the release to [CHANGELOG.md](./CHANGELOG.md): what changed, what stops working (if anything) and what players should do.
- [ ] Review [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md); add anything new.
- [ ] Recapture README screenshots if a shown screen changed: `MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium`.

## Verify

- [ ] Every command in [CI.md](./CI.md) exits 0 locally, including `npm run test:e2e:browsers`.
- [ ] The CI workflow is green on the release pull request, or run it from the Actions tab.
- [ ] `npm run audit:deps` reports no vulnerability in a shipped dependency.
- [ ] After merging to `main`, the "Deploy to GitHub Pages" run is green, including its live smoke test.
- [ ] From any machine: `MMA_SITE_URL=https://m-mashreghi.github.io/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts --project=chromium --project=firefox --project=webkit --workers=1` passes. (One worker: Firefox's test driver times out with several browsers in parallel on a busy machine.)
- [ ] The live page's `assets/index-*.js` name matches a local `npm run build` of the same commit.

## Release

- [ ] Annotated tag on the deployed commit: `git tag -a vX.Y.Z -m "Market Maker Academy X.Y.Z"`, then `git push origin vX.Y.Z`.
- [ ] Optional, with the owner's approval: a GitHub release page with the change log entry.

## After

- [ ] Open the live site in a normal browser window: the update notice appears for returning visitors, and "Reload to update" shows the new version on the home page.
- [ ] If something is broken: follow "Rollback and manual recovery" in [DEPLOYMENT.md](./DEPLOYMENT.md), then fix forward with a patch release.
- [ ] Close the issues the release fixed and note the version in each.
