# TASK-4.7 — Scenario balance, trust and author documentation

| Field | Value |
|---|---|
| **ID** | `TASK-4.7` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.6](./TASK-4.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Prevent broken or misleading challenges.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.7.1** — Create scenario acceptance spreadsheet/Markdown matrix.
- [x] **4.7.2** — Run scripted conservative and aggressive policies on every seed.
- [x] **4.7.3** — Define baseline limits, illustrative objectives and zero guarantee of positive P&L.
- [x] **4.7.4** — Review fairness, playability and fail states.
- [x] **4.7.5** — Write contributor scenario-creation template.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Every scenario has minimum one passing reference playthrough.
- [x] All hidden inputs revealed only in debrief.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Every scenario has minimum one passing reference playthrough.
- **Verification 2:** All hidden inputs revealed only in debrief.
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
| Files changed | src/test/scenario-acceptance.test.ts and scenario-acceptance.json (new); src/test/scenarioFixtures.ts (qaSeeds moved here); src/test/qa-seeds.test.ts; src/content/scenarios.test.ts (template test); docs/SCENARIO_ACCEPTANCE.md (new, matrix generated from runs); docs/templates/scenario-template.json (new); docs/SCENARIO_AUTHORING.md (contributor template and checklist). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (949 tests), `npm run build`, `npm run test:e2e` (36 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (51 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: my first draft of the review said S10's aggressive player had the worst single loss; the matrix shows S03 and S04 lose more, so the row now states its fill count instead. An early version imported the QA seed list from a test file, which re-ran that file's tests inside this one; the list moved to scenarioFixtures.ts. |
| Scenario/fixture or E2E evidence | Matrix: a conservative player (6 ticks, 1 unit, inventory band 4, cancels on news) and an aggressive one (1 tick, 3 units, no position management) played all ten scenarios on eleven seeds each (eight balance seeds plus three QA seeds), 220 runs through the game adapter. All 220 complete at the scenario length; no position ever passes its limit, and orders that would are rejected with POSITION_LIMIT or INSUFFICIENT_INVENTORY; every scenario fills each player on at least one seed. No guaranteed profit: in every scenario each player loses money on at least one seed (profitable seeds range from 1 of 11 to 10 of 11), and the test fails if that changes. Reference playthroughs: every scenario has pinned fixture runs with at least two policies and an instructor walkthrough. Hidden inputs: for each scenario a test steps a QA seed second by second and finds no private headline and no fair value in the player view or event log before the end, and no reveal before the end; after it, only S04 (reveal policy reveal_private_after_finish) returns a reveal, with its private headline, and the other nine return none. The contributor template validates and registers as a playable scenario. |
| Security/accessibility notes | Documentation and tests only; no UI change in this task. |
| Changes to contracts or ADRs | None. New test-only data file src/test/scenario-acceptance.json and the documentation template. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
