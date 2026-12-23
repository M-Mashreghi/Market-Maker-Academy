# TASK-4.6 — High volatility and tournament S09–S10

| Field | Value |
|---|---|
| **ID** | `TASK-4.6` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.2](./TASK-4.2.md), [TASK-4.3](./TASK-4.3.md), [TASK-4.4](./TASK-4.4.md), [TASK-4.5](./TASK-4.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Complete launch scenario catalog.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.6.1** — Build S09 Volatility Shock with regime switch.
- [x] **4.6.2** — Build S10 Multi-Regime Tournament with several chapters.
- [x] **4.6.3** — Add difficulty labels and suggested prerequisite lessons.
- [x] **4.6.4** — Provide 3 stable seeds per scenario for QA.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Ten registered scenarios complete from start to finish.
- [x] Tournament aggregates round metrics correctly.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Ten registered scenarios complete from start to finish.
- **Verification 2:** Tournament aggregates round metrics correctly.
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
| Files changed | content/scenarios/scenario-S09.json (version 2) and scenario-S10.json (new); prerequisiteLessons in all ten scenario files; lessons L22, L23, L24 relinked to S10; specs/schemas/scenario-v1 and v2 (optional eventModel.regimes; v2 chapters and prerequisiteLessons); src/core/types/scenario.ts, src/core/market/fairValue.ts, src/core/sim/run.ts (regimes); src/content/scenarios.ts and scripts/contract_validator.py (rules); src/features/play/modes.ts; src/features/result/{debrief.ts (chapterResults), ResultScreen.tsx (Chapter by chapter)}; src/features/scenarios/ScenariosScreen.tsx (Study first links); src/test/{qa-seeds.test.ts, qa-seeds.json, scenarioPolicies.ts, scenarioFixtures.ts, scenario-fixtures.test.ts, news-reaction.test.ts}; agent, content, result, scenarios-screen and e2e tests; docs/QA_SEEDS.md, docs/scenarios/S09.md and S10.md, CURRICULUM_AUDIT, SCENARIO_AUTHORING, DATA_CONTRACTS, ENGINE_FORMAL_SPEC, AGENT_AND_MARKET_MODELS. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (934 tests), `npm run build`, `npm run test:e2e` (36 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (51 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: a public-news regression test zeroed the S09 volatility without removing its new regimes and the engine rightly refused the scenario; the test now builds a single-regime calm copy. The keyboard test needed one more ArrowUp to reach Volatility Storm now that the tournament is last, and a run-record test expected S09 version 1. |
| Scenario/fixture or E2E evidence | Ten registered scenarios complete from start to finish: for every scenario and each of its three QA seeds, a quoting player runs through the game adapter to the end (status finished, last event run_finished, end time equal to the session length, at least one fill), and the no-action runs reproduce pinned digests in src/test/qa-seeds.json; docs/QA_SEEDS.md lists the 30 run links. Tournament aggregation: on eight seeds and two policies the S10 chapters are exactly 0:00-1:00, 1:00-2:00, 2:00-3:00, their profit or loss adds up to the engine's result, their fills to the run's fill count, their units to the units traded, and the largest chapter position equals the session's; an independent equity calculation matches the first two chapters. Regimes: the engine switches the fair-value step size at each regime time (tested on the generated path), refuses malformed regimes, and scenarios without regimes keep identical configs and digests (all earlier golden replays and fixtures unchanged). S09 balance on eight seeds: the same quote has a positive markout in the calm start on every seed and a lower one in the storm on most seeds; widening in the storm always cuts storm fills but wins the storm on some seeds and loses on others. Difficulty labels and Study first links appear on every scenario card (component test), and every suggested lesson exists (content test). Browser tests play the tournament to the end through both review checkpoints and read the chapter table. |
| Security/accessibility notes | Chapter by chapter is a labelled region with a captioned table (row headers per chapter, a Whole session footer row) inside a focusable scroll region. Study first links have the lesson id and title as their text. |
| Changes to contracts or ADRs | Optional `eventModel.regimes` in scenario v1 and v2 (engine-visible); optional `chapters` and `prerequisiteLessons` in scenario v2; `GameMode.chapters`, `GameMode.prerequisiteLessons`; `Debrief.chapters` (`ChapterResult`). S09 is now version 2 (regimes, chapters); S10 (mode `tournament`) is version 1. ENGINE_VERSION unchanged at 0.3.0. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
