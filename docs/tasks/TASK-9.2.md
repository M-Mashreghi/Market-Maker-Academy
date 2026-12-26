# TASK-9.2 — GitHub Pages production deployment

| Field | Value |
|---|---|
| **ID** | `TASK-9.2` |
| **Phase** | 9 — Open-source launch and GitHub Pages release |
| **Status** | `[ ]` Pending *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-9.1](./TASK-9.1.md), [TASK-0.6](./TASK-0.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Offer a live free demo users can access from README.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **9.2.1** — Create Pages build/deploy GitHub Actions workflow.
- [x] **9.2.2** — Configure repository subpath and HashRouter routes.
- [x] **9.2.3** — Verify deep links, assets, redirects and cache updates.
- [x] **9.2.4** — Include deployment rollback and manual recovery steps.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Live site serves all routes without backend.
- [x] Deployment workflow publishes tested artifact only.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Live site serves all routes without backend.
- **Verification 2:** Deployment workflow publishes tested artifact only.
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
| Files changed | .github/workflows/pages.yml (push to main and manual; gates, artifact smoke test, deploy, live smoke test), e2e/deployed.spec.ts (new), playwright.config.ts (no local server when MMA_SITE_URL is set), config/workflows.test.ts, docs/DEPLOYMENT.md. Commits de98de0 and babf67d. |
| Commands and exit codes | Gate before commit: `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58), `npm run typecheck`, `npm run lint`, `npm run test` (1427 tests), `npm run build`, `npm run test:e2e` (106 tests), all exit 0. Built with `MMA_BASE_PATH=/Market-Maker-Academy/ npx vite build --outDir dist-pages` (0), served by `npx vite preview --base /Market-Maker-Academy/ --port 4180`, then `MMA_SITE_URL=http://127.0.0.1:4180/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts --project=chromium --project=firefox --project=webkit`: 6 passed, exit 0. Without the variable the spec is skipped. |
| Scenario/fixture or E2E evidence | 9.2.1: the workflow runs typecheck, lint, unit tests and browser tests, builds with the repository base path, smoke-tests that exact `dist/` under the path, and only then uploads it; deploy needs build; live-smoke needs deploy (order enforced by `config/workflows.test.ts`). 9.2.2: hash routes and `MMA_BASE_PATH` were proven in TASK-0.6; the smoke test opens 11 routes by deep link and reload under `/Market-Maker-Academy/` with no failed request. 9.2.3: locally verified (deep links, assets, security policy, versioned offline cache listing every loaded asset, manifest); verified on the live site: GitHub Actions run 51956981203 (Deploy to GitHub Pages, push of babf67d): build success, deploy success, Smoke-test the live site success. From this PC: `MMA_SITE_URL=https://m-mashreghi.github.io/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts --project=chromium --project=firefox --project=webkit`: 6 passed, exit 0; the live page loads `assets/index-CyGL9q4L.js`, the same file name as the local build of babf67d. 9.2.4: rollback and recovery steps in docs/DEPLOYMENT.md. |
| Security/accessibility notes | Only the deploy job has `pages: write` and `id-token: write`; checkout keeps no credentials; no secrets. |
| Changes to contracts or ADRs | docs/DEPLOYMENT.md: Pages now deploys on each push to main (owner chose public repository plus Pages on 2026-12-25). |
| Remaining blockers | None. The first Linux runs (2026-12-25) failed 12 browser tests that Windows did not show: axe `scrollable-region-focusable` on the market depth grid (wider Linux fonts made it scroll without being focusable), and visual tests with no Linux baselines. Fixed in babf67d: each depth table scrolls in its own focusable, named region; text buttons wrap; a wide-font test (Verdana or DejaVu Sans, 200% text, 320 px) fails without the fix; visual tests skip where no baselines exist (KNOWN_LIMITATIONS.md 16). Live URL: https://m-mashreghi.github.io/Market-Maker-Academy/ (owner made the repository public and enabled Pages on 2026-12-26). |
| Review / completion date | 2026-12-26 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [x] Use GitHub Pages static build with correct Vite base and hash routing.
- [x] Do not push or deploy without user authorization; record actual URL only when verified.

These items are mandatory acceptance obligations, not optional suggestions.
