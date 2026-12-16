# TASK-2.5 — Round controls and virtual-time presentation

| Field | Value |
|---|---|
| **ID** | `TASK-2.5` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.3](./TASK-2.3.md), [TASK-1.8](./TASK-1.8.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Connect human actions to a fair deterministic round loop.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.5.1** — Implement start, pause, resume, advance step and end.
- [x] **2.5.2** — Show current virtual time and remaining rounds.
- [x] **2.5.3** — Define no-pause mode for timed assessment separately.
- [x] **2.5.4** — Buffer event rendering without dropping engine events.
- [x] **2.5.5** — Protect against duplicate clicks and actions while finished.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Pausing never advances virtual events.
- [x] Identical action log yields same finish result.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Pausing never advances virtual events.
- **Verification 2:** Identical action log yields same finish result.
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
| Files changed | src/app/{sessionClock.ts, adapter.ts, gameAdapter.ts} and tests; src/core/types/engine-api.ts and src/core/sim/run.ts (`end`); src/features/play/{RoundControls.tsx, RunScreen.tsx} and tests; src/features/desk/TradingDesk.tsx; src/shared/ui/singleClick.ts; e2e/round-controls.spec.ts; src/styles/global.css. Commits on `main`: 93beb78 (2.5.1, 2.5.3, 2.5.4), 7ddeeee (2.5.2, 2.5.5), then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (635 tests), `npm run build`, `npm run test:e2e` (21 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | An hour of wall time while paused leaves the same snapshot object. A run with irregular ticks, repeated pauses and single rounds gives the same `RunResult` (digests included) and the same events as twelve plain rounds. Ending early replays to the same digest in all three modes. One tick that crosses rounds reports every fill once. The browser test runs, pauses, steps and ends a session by keyboard and mouse. |
| Security/accessibility notes | One button element serves start, pause and resume, so keyboard focus survives each change. Quiet rounds are shown but not announced while the clock runs. Ending early asks first. Clock timers stop when the screen is left. |
| Changes to contracts or ADRs | `EngineApi.end` and `GameAdapter.pause/resume/end` added (docs/ENGINE_FORMAL_SPEC.md). A round is 10 seconds of market time. The timed clock policy is defined in docs/ASSESSMENT_PROTOCOL.md and not offered to players yet. |
| Remaining blockers | None. The finished desk has no link to a result screen until TASK-2.7. |
| Review / completion date | 2026-12-16 |
