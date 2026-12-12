# TASK-0.4 — Unit and browser test infrastructure

| Field | Value |
|---|---|
| **ID** | `TASK-0.4` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.2](./TASK-0.2.md), [TASK-0.3](./TASK-0.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Make correctness verifiable from the first feature.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.4.1** — Configure Vitest and component testing utilities.
- [x] **0.4.2** — Configure Playwright smoke tests and deterministic fixtures.
- [x] **0.4.3** — Add CI-friendly no-network testing scripts.
- [x] **0.4.4** — Add example core invariant and page smoke tests.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] npm run test passes.
- [x] Playwright smoke launches the local app.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** npm run test passes.
- **Verification 2:** Playwright smoke launches the local app.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Verified on 2026-12-12 by execution agent.**

| Field | Execution agent entry |
|---|---|
| Implementation summary | Vitest (node default, per-file jsdom) with Testing Library and jest-dom; Playwright 1.63.0 smoke suite against `vite preview` of the production build that fails on any non-local request and on console errors. Example core invariant tests (contracts, purity boundary) and page smoke tests (landmarks, skip link keyboard flow, 360px layout). |
| Files created/modified | vite.config.ts (test block); src/test/setup.ts; tsconfig.test.json; playwright.config.ts; e2e/smoke.spec.ts; src/app/App.test.tsx; src/core/types/contracts.test.ts; src/test/core-boundary.test.ts |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 3 files / 29 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 3 Playwright tests); `python3 scripts/check_plan.py` (exit 0); `python3 scripts/verify_examples.py` (exit 0); `python3 scripts/check_governance.py` (exit 0) |
| Test outputs / exit codes | All listed commands exited 0 except the intentional negative checks noted above. |
| Edge cases covered | Forbidden-source fixtures for the boundary scanner; external-request and console-error detection in E2E; keyboard-only skip link. |
| Documentation updated | docs/setup/LOCAL_DEVELOPMENT.md |
| Remaining risks / blockers | No hosted CI workflow yet (GitHub Actions belongs with TASK-0.6 and needs user approval to enable Pages). Fresh machines need `npx playwright install chromium`. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
