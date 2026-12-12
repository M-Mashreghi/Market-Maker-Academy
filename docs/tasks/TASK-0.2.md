# TASK-0.2 — Repository and Vite/React scaffold

| Field | Value |
|---|---|
| **ID** | `TASK-0.2` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.1](./TASK-0.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Create the minimal browser application that builds locally without a server.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.2.1** — Initialize Vite React TypeScript strict app.
- [x] **0.2.2** — Add scripts for dev, typecheck, lint, test and build.
- [x] **0.2.3** — Define src/features src/core src/content src/ui boundaries.
- [x] **0.2.4** — Create gitignore, package lock and environment-free setup.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] npm run build completes.
- [x] npm run typecheck completes with zero errors.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** npm run build completes.
- **Verification 2:** npm run typecheck completes with zero errors.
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
| Implementation summary | Vite 8 + React 19 + strict TypeScript 6 app scaffold with relative `base` for sub-path static hosting. Scripts: dev, build, preview, typecheck, lint, test, test:e2e, verify, check:plan. Folder boundaries documented in `src/README.md`. Honest placeholder shell (no fake market data). `.nvmrc` pins Node 22; `package-lock.json` pins resolved versions; no environment variables. |
| Files created/modified | package.json; package-lock.json; .nvmrc; index.html; vite.config.ts; tsconfig.json; tsconfig.app.json; tsconfig.node.json; tsconfig.test.json; eslint.config.js; src/main.tsx; src/app/App.tsx; src/app/App.test.tsx; src/styles/global.css; src/README.md; docs/setup/LOCAL_DEVELOPMENT.md; GETTING_STARTED.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 3 files / 29 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 3 Playwright tests); `python3 scripts/check_plan.py` (exit 0); `python3 scripts/verify_examples.py` (exit 0); `python3 scripts/check_governance.py` (exit 0) |
| Test outputs / exit codes | All listed commands exited 0 except the intentional negative checks noted above. |
| Edge cases covered | Shell test asserts no money figures are rendered and the unplayable status is stated; 360px viewport has no horizontal overflow (E2E). |
| Documentation updated | docs/setup/LOCAL_DEVELOPMENT.md, GETTING_STARTED.md, src/README.md |
| Remaining risks / blockers | License not yet chosen (TASK-9.4), so `package.json` has no license field. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
