# TASK-6.3 — Reference bots and fair benchmark comparisons

| Field | Value |
|---|---|
| **ID** | `TASK-6.3` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.2](./TASK-6.2.md), [TASK-4.7](./TASK-4.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Provide useful comparisons without implying profit guarantees.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.3.1** — Implement passive fixed-spread bot and inventory-aware bot.
- [x] **6.3.2** — Run bots on seeded exogenous tape with documented counterfactual limits.
- [x] **6.3.3** — Score P&L, exposure and quote availability separately.
- [x] **6.3.4** — Specify deterministic normalization across challenge difficulty.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Same version benchmark yields identical score vectors.
- [x] Benchmarks cannot use hidden future information.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Same version benchmark yields identical score vectors.
- **Verification 2:** Benchmarks cannot use hidden future information.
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
| Files changed | src/features/benchmark/bots.ts (new: `PASSIVE_BOT`, `INVENTORY_BOT`, `IDLE_BOT`, `runBot`, `scoreVector`, `normalize`, `compareWithBenchmarks`, `MIN_BAND_TICKS`); src/test/benchmark.test.ts and pinned src/test/benchmark-vectors.json (new); docs/SCORING.md (bots, counterfactual limits, score vector, normalization). One commit on `main`, then this log. The on-screen comparison panel is TASK-6.5.1. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1296 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first test file sat in src/features, where tests have no Node types for reading the pinned file; `tsc` failed in the gate before commit, and it moved to src/test with the other pinned fixtures. |
| Scenario/fixture or E2E evidence | 6.3.1: a fixed-spread bot and an inventory-aware bot (1 tick of skew per unit, band of 4) both trade in every scenario; the inventory-aware bot's largest distance from its start is at most 5 units everywhere and no larger than the fixed-spread bot's in at least 9 of 10 scenarios. 6.3.2: bots run on the real engine with the player's scenario version, seed, command delay and end time; counterfactual limits are documented. Hidden or future information: in all 10 scenarios every event in every view a bot decided from is public or its own, deciding again from each recorded view gives identical commands, and a session ended at 60 s has exactly the same decisions up to then as the full session. 6.3.3: profit or loss, largest and average distance from the starting units and quote availability are reported separately for the player, the no-action run and each bot. 6.3.4: result position (player minus no action over better bot minus no action), exposure over the position limit and quote availability; hand-checked cases (0.25, -1, the limit share) and refusal when the band is under 10 ticks or there are no bots. Same version gives identical vectors: pinned for idle, fixed-spread and inventory bots in all 10 scenarios, a second run equals the pin, and comparing a player run twice gives equal results. On the pinned seed the bots lose against doing nothing in most scenarios, which the docs state. |
| Security/accessibility notes | No UI change in this task. |
| Changes to contracts or ADRs | New benchmark module; score vector and normalization documented in docs/SCORING.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
