# TASK-4.2 — Classic quoting scenarios S01–S02

| Field | Value |
|---|---|
| **ID** | `TASK-4.2` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.1](./TASK-4.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Provide accessible introduction to quoting and spread decisions.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.2.1** — Build S01 First Quote with deterministic customer order flow.
- [x] **4.2.2** — Build S02 Tight vs Wide with visible fill tradeoffs.
- [x] **4.2.3** — Tune early sessions for clear feedback rather than guaranteed profit.
- [x] **4.2.4** — Include scripted instructor walkthrough and tests.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Both scenarios have seed fixtures and objectives.
- [x] Players see distinct outcomes for different quotes.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Both scenarios have seed fixtures and objectives.
- **Verification 2:** Players see distinct outcomes for different quotes.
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
| Files changed | content/scenarios/scenario-S02.json (new); src/test/{scenarioPolicies.ts, scenarioFixtures.ts, scenario-fixtures.test.ts, scenario-fixtures.json}; docs/scenarios/S01.md and S02.md (instructor notes and scripted walkthroughs); lessons L04 and L07 now practise in S02, curriculum matrix regenerated; home status note; tests for four modes; vite.config.ts test timeout. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (808 tests), `npm run build`, `npm run test:e2e` (32 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (48 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Before the commit, my first fixture seeds contained dashes, which run links do not accept; I changed them to `firstquote` and `tightorwide` so the walkthrough links work. With a fourth mode, two heavy simulation tests passed 60 s under full parallel load, so the global test timeout is now 180 s (the slowest takes about 30 s alone). |
| Scenario/fixture or E2E evidence | Both scenarios have fixture seeds (`firstquote`, `tightorwide`) with pinned no-action, tight and wide baseline runs in `src/test/scenario-fixtures.json`; objectives are in each scenario file. Distinct outcomes: on eight balance seeds the tight quote fills more than the wide one in both S01 and S02 (for example S02 fixture: 15 fills against 5). No guaranteed profit: on both scenarios neither width wins on profit on every seed, and the no-action run gains on one fixture and loses on the other. Baseline policies get no rejections. The walkthrough docs show the pinned table and a test checks every row against a fresh run. Browser test: the S02 walkthrough link opens Tight or Wide? on its seed with S02 version 1 in the run record. |
| Security/accessibility notes | No new UI controls. The new mode appears in the existing radio group and Scenarios list; keyboard order tests were updated. |
| Changes to contracts or ADRs | New scenario S02 version 1 (mode id `tightwide`). S01 unchanged. No engine change. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-22 |
