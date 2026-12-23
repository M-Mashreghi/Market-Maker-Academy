# TASK-8.4 — Offline PWA and resilient storage

| Field | Value |
|---|---|
| **ID** | `TASK-8.4` |
| **Phase** | 8 — Accessibility, localization, offline and security |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.6](./TASK-6.6.md), [TASK-8.1](./TASK-8.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Make the game usable with unreliable connections and free static hosting.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.4.1** — Add app manifest and service worker with versioned cache strategy.
- [x] **8.4.2** — Cache shell and built-in scenario content for offline play.
- [x] **8.4.3** — Provide first-load offline messaging and update prompt.
- [x] **8.4.4** — Document cache invalidation and fallback when storage denied.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Play built-in scenario after first successful online load offline.
- [x] New deployment invalidates stale content predictably.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Play built-in scenario after first successful online load offline.
- **Verification 2:** New deployment invalidates stale content predictably.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | config/serviceWorker.ts and serviceWorker.test.ts (new); vite.config.ts; public/manifest.webmanifest, public/icon.svg (new); index.html (manifest, icon, theme color); src/app/offline.ts, OfflineNotice.tsx, offline.test.tsx (new); src/app/AppShell.tsx, App.test.tsx; src/styles/global.css; e2e/offline.spec.ts (new), e2e/smoke.spec.ts; docs/OFFLINE.md (new), docs/FILE_MAP.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1406 tests), `npm run build`, `npm run test:e2e` (89 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first offline browser run failed: cached scripts did not match because the preview server sends `Vary: Origin` and module scripts carry an Origin header, so the worker now matches with `ignoreVary`. An offline reload was reported as unsupported because `register()` can fail offline; a page already controlled by the worker now counts as ready. The gate then found two tests assuming one status region per page, and a click that missed because the Ready message appeared above the desk and moved it; the notice now sits in the footer. |
| Scenario/fixture or E2E evidence | 8.4.1: the manifest names the app with standalone display, theme color and an SVG icon; `npm run build` writes `sw.js` whose cache `mma-<version>` uses a SHA-256 of every precached file name and content (equal builds give equal versions; any change gives a new one), and the generator refuses unsafe paths. 8.4.2: the precache holds the page, all emitted files except source maps (the script carries all built-in content), the manifest and icon; a script-context test shows install fills it and offline requests are served without network, and the real browser test loads the build, goes offline, reloads, plays a round of Inventory Trap and opens lesson L05. 8.4.3: messages for ready (once), offline when saved, offline before the first save, no worker support, and a waiting update with Reload to update that sends SKIP_WAITING and reloads exactly once (tests with simulated workers). 8.4.4: docs/OFFLINE.md covers what is cached, versioning, invalidation (activation deletes older `mma-` caches only, shown by test), IndexedDB staying separate, and fallbacks when the worker or storage is refused. Acceptance: offline play of a built-in scenario after one online visit (browser test); a new deployment gets a new cache and older ones are deleted on activation (tests). The worker handles only same-origin GET requests and never POSTs or caches other sites (test). |
| Security/accessibility notes | The notice is a polite status region present from the start; the update action is a named button and its text explains what reloading ends. |
| Changes to contracts or ADRs | docs/OFFLINE.md. |
| Remaining blockers | None. The worker runs only where the site is served over HTTPS or localhost (browser rule); GitHub Pages serves HTTPS. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Cache versioned immutable assets safely, do not serve stale mismatched engine/scenario packs.
- [ ] Guest remains playable when storage denied; imported data never executes code.

These items are mandatory acceptance obligations, not optional suggestions.
