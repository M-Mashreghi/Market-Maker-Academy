# TASK-4.3 — Risk scenarios S03–S04

| Field | Value |
|---|---|
| **ID** | `TASK-4.3` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.1](./TASK-4.1.md), [TASK-1.7](./TASK-1.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Create inventory and informed-flow challenges.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.3.1** — Build S03 Inventory Trap with position pressure.
- [x] **4.3.2** — Build S04 Informed Trader with private information boundary.
- [x] **4.3.3** — Define fairness of informed signals and after-run reveal.
- [x] **4.3.4** — Add objective-specific risk explanations.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] No hidden signals leak during run.
- [x] Inventory limits work under both scenarios.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** No hidden signals leak during run.
- **Verification 2:** Inventory limits work under both scenarios.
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
| Files changed | content/scenarios/scenario-S03.json (new); src/core/sim/run.ts (`revealRun`), src/core/types/errors.ts (`REVEAL_NOT_ALLOWED`); src/app/{adapter.ts, gameAdapter.ts} (`reveal()`); src/features/result/{reveal.ts, RevealPanel.tsx, ResultScreen.tsx, debrief.ts, finishedRuns.ts}; src/features/play/RunScreen.tsx; src/test/{reveal.test.ts, scenarioPolicies.ts, scenarioFixtures.ts, scenario-fixtures.test.ts, scenario-fixtures.json}; docs/scenarios/S03.md and S04.md; lessons L05, L08, L09, L13 and L19 relinked; ENGINE_FORMAL_SPEC, ADR-0008 addendum, DATA_CONTRACTS. Two commits on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (829 tests), `npm run build`, `npm run test:e2e` (33 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (48 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. During the work, my first S04 walkthrough sentence claimed when the informed trader traded, which the reveal data did not show; I rewrote it to state only the tested averages. |
| Scenario/fixture or E2E evidence | No hidden signals leak: a test plays Informed Traders with quotes every 10 s and checks that no transition event or player view contains the private headline, a fair value event or an informed-trader id, and that the reveal is refused at every step before the end; the browser test checks the page never shows the private headline during 12 rounds and shows it in the debrief afterwards. The reveal is also refused for Classic after the end. Inventory limits: in S03 orders of 12 units are accepted and 13 refused with POSITION_LIMIT on both sides; in S04 a 16-unit buy is refused with POSITION_LIMIT and an 11-unit sell with INSUFFICIENT_INVENTORY. S03 balance on eight seeds: a quote that ignores inventory hits the limit on at least one seed, the skewed quote never does and ends within 6 units, and the skewed quote loses less on most seeds. Profit sources add up exactly to the engine profit or loss in Classic, Inventory Trap and Informed Traders. Fairness rules are printed from the engine's informed-trader parameters. Walkthrough tables for S03 and S04, and the S04 reveal summary, are checked against fresh runs. |
| Security/accessibility notes | The reveal is a labelled region with a captioned table (row headers are fill ids) in a scrollable, focusable region; headlines use q elements; objectives and risks are a labelled region with lists. |
| Changes to contracts or ADRs | Engine API addition `revealRun` and error code `REVEAL_NOT_ALLOWED` (ADR-0008 addendum, additive; player view and replay digests unchanged). `GameAdapter.reveal()` and `FinishedRun.reveal`. New scenario S03 version 1 (mode id `inventory`). |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
