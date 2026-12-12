# TASK-0.6 — Static deploy proof-of-concept

| Field | Value |
|---|---|
| **ID** | `TASK-0.6` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.4](./TASK-0.4.md), [TASK-0.5](./TASK-0.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Prove free zero-backend GitHub Pages hosting before deep development.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.6.1** — Set Vite base for repo path via environment config.
- [x] **0.6.2** — Select HashRouter or equivalent static-safe routing.
- [x] **0.6.3** — Document GitHub Pages GitHub Actions deployment.
- [x] **0.6.4** — Verify assets and refresh work on a nested repository path.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Static build serves without API.
- [x] Manual refresh of nested route does not 404.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Static build serves without API.
- **Verification 2:** Manual refresh of nested route does not 404.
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
| Files changed | config/basePath.ts and basePath.test.ts (new); vite.config.ts (`base` from `MMA_BASE_PATH`, default `./`; config tests included); tsconfig.node.json; eslint.config.js; src/app/router.ts and router.test.ts (new); src/app/App.tsx and App.test.tsx (hash-routed screens, not-found state, skip link keeps the route); .github/workflows/pages.yml (new, `workflow_dispatch` only); e2e/nested-path.spec.ts (new); e2e/smoke.spec.ts and e2e/design-system.spec.ts (new home status text); docs/DEPLOYMENT.md (rewritten), docs/ARCHITECTURE.md, docs/RUNBOOK.md. Commits on `main`: 29f0392 (0.6.1), 6cb787e (0.6.2), 263c891 (0.6.3), bc995a4 (0.6.4), then this log. |
| Commands and exit codes | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 506 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 10 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0). Manual: `MMA_BASE_PATH=/Market-Maker-Academy/ npx vite build` emits `/Market-Maker-Academy/assets/...` URLs; `MMA_BASE_PATH=bad` fails the build naming the variable. Failure on the way: 6cb787e changed the home status text and was committed after unit tests only, which broke `e2e/design-system.spec.ts`; found by the next e2e run and fixed in bc995a4. Browser tests now run before every UI commit. |
| Scenario/fixture or E2E evidence | `e2e/nested-path.spec.ts` serves the relative build and an absolute-base build under `/Market-Maker-Academy/` with Pages-like rules (404 outside the folder, no API, `/api/health` is 404). For both: all assets load from the folder; deep link and reload of `#/learn` return 200 and show the Academy screen; `#/play/S01-demo` resolves; reload of `#/nowhere` shows the in-app "Page not found"; the home link returns to `#/`; no failed requests, page errors or console errors. |
| Security/accessibility notes | Base path is validated (no scheme, `//`, traversal, query or hash). Workflow: `workflow_dispatch` only, checkout without stored credentials, `contents: read` for build, `pages: write`/`id-token: write` only in the deploy job. Skip link focuses main without changing the route. |
| Changes to contracts or ADRs | Routing is an in-repo hash router instead of React Router's HashRouter (same URL contract `#/path`, no dependency); recorded in ARCHITECTURE.md and DEPLOYMENT.md. New build variable `MMA_BASE_PATH`. |
| Remaining blockers | Enabling GitHub Pages and running the workflow are owner steps (Settings → Pages → Source: GitHub Actions, then Run workflow); no agent changed repository settings, and nothing is deployed. Actions are pinned to major versions; SHA pinning and automatic deploys are TASK-9.2. |
| Review / completion date | 2026-12-12 |
