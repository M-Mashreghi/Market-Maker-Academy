# TASK-2.7 — Complete first playable game loop

| Field | Value |
|---|---|
| **ID** | `TASK-2.7` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.6](./TASK-2.6.md), [TASK-1.9](./TASK-1.9.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Ship end-to-end vertical slice before broad content.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.7.1** — Wire Classic scenario through play and results.
- [x] **2.7.2** — Implement restart and same-seed replay from settings.
- [x] **2.7.3** — Add first-try guided tooltips and optional skip.
- [x] **2.7.4** — Implement accessible result screen with score explanation.
- [x] **2.7.5** — Add E2E from landing to completed run.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] New guest can complete one playable round chain.
- [x] E2E checks event counts, P&L and navigation.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** New guest can complete one playable round chain.
- **Verification 2:** E2E checks event counts, P&L and navigation.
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
| Files changed | src/features/result/{debrief.ts, finishedRuns.ts, ResultScreen.tsx} and tests; src/features/coach/{tips.ts, Coach.tsx}; src/features/play/{SeedForm.tsx, PlayScreen.tsx, RunScreen.tsx}; src/features/desk/{quote.ts, QuoteEditor.tsx} (Center on market); src/app/screens.tsx; e2e/classic-round.spec.ts; docs/ENGINE_ASSUMPTIONS.md. One commit on `main` with all five subtasks, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (661 tests), `npm run build`, `npm run test:e2e` (22 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | The browser test goes from the landing page through 12 rounds of seed 00010f10ffab to the debrief and checks that cash, P&L, fill count and last event number match the desk, that focus lands on the heading, and that the same market restarts at 0:00. `Compared with doing nothing` is a second engine run without orders. No-order, only-rejected and nobody-traded results each get their own explanation. |
| Security/accessibility notes | Focus moves to the debrief link when the session ends by itself and to the heading on the debrief. Tips sit in the page and never cover the desk. The debrief uses public data only, says it is not verified or ranked, and never claims to know who traded. |
| Changes to contracts or ADRs | `#/result/:runId` now shows finished runs of the current page visit; nothing is stored, so a reload forgets them and says so. There is no single score: docs/SCORING.md forbids an arbitrary one. |
| Remaining blockers | None for this task. Open engine limitation: noise takers accept any price, so quoting 5,000 ticks away earns a median of 399.30 in Classic against 0.55 for a 2-tick quote (docs/ENGINE_ASSUMPTIONS.md). The debrief flags such fills; the fix needs an engine version bump. The post-run reveal of private information in Informed Traders is not built. |
| Review / completion date | 2026-12-16 |
