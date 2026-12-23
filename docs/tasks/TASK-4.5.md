# TASK-4.5 — Competitor and latency scenarios S07–S08

| Field | Value |
|---|---|
| **ID** | `TASK-4.5` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.1](./TASK-4.1.md), [TASK-1.6](./TASK-1.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Create advanced strategic pressure from rivals and delays.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.5.1** — Build S07 Maker Competition with quote competition.
- [x] **4.5.2** — Build S08 Latency Challenge with explicit delayed action queue.
- [x] **4.5.3** — Keep delay semantics deterministic and visible.
- [x] **4.5.4** — Label simplified network latency model assumptions.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Delayed actions cannot execute before scheduled time.
- [x] Competition affects queue or fills without arbitrary cheats.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Delayed actions cannot execute before scheduled time.
- **Verification 2:** Competition affects queue or fills without arbitrary cheats.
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
| Files changed | content/scenarios/scenario-S07.json and scenario-S08.json (new); specs/schemas/scenario-v2.schema.json (optional latencyMs); src/app/adapter.ts and gameAdapter.ts (delayed command queue: pending, delivered, dropped); src/content/scenarios.ts (latency field, generated rule); src/features/play/{modes.ts, RunScreen.tsx, OnTheWay.tsx}; src/features/desk/TradingDesk.tsx (quote sent message); src/features/result/{debrief.ts, ResultScreen.tsx} (queue losses, delay summary); src/test/{scenarioPolicies.ts (now plays through the game adapter), scenarioFixtures.ts, scenario-fixtures.test.ts, scenario-fixtures.json}; adapter, result and e2e tests; docs/scenarios/S07.md and S08.md; lessons L11 and L18 relinked to S07; ENGINE_FORMAL_SPEC, ARCHITECTURE, SCENARIO_AUTHORING, DATA_CONTRACTS. Two commits on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (891 tests), `npm run build`, `npm run test:e2e` (35 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (50 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: my first S07 test claimed improving fills at least as often on every seed; seed balance7 filled fewer (24 against 25), so the test and walkthrough now claim more in total and on most seeds. In the S08 browser test the quote buttons are disabled before the first round (no market yet), so the test plays one round first. |
| Scenario/fixture or E2E evidence | S07: a rival market maker quotes 2 ticks from its price in up to 4 units. On eight seeds, improving on it by 1 tick fills more in total and on most seeds (not on every seed: one seed fills fewer), and joining its price loses trades to queue priority on most seeds. The debrief names each such trade (time, price, the player's order and the event that accepted it) from public data only; for seed rivalmaker the joining round shows 3, the improving round 0, and a component test checks the exact sentence. S08: every player command is held by the game adapter for exactly 2 s and handed to the engine in the order sent; adapter tests check delivery at sent time + delay and never earlier, order within one advance, delayed rejections reported on arrival, dropped commands after the end, identical digests for two identical runs, and an engine replay of the recorded actions that reproduces the run. Balance on eight seeds: the news-reacting player never fills within 2 s after a headline without the delay but does on most seeds with it, late cancels (UNKNOWN_ORDER) occur only with the delay, and the same player does worse with the delay on most seeds but not all. The policy harness now runs through the game adapter, and every earlier pinned fixture is unchanged, which also shows the adapter matches the engine. A browser test shows the waiting quote (sent 0:10, arrives 0:12), its delivery, and the delay sentence in the debrief. |
| Security/accessibility notes | Orders on their way is a labelled region with an ordered list named Commands on the way; each entry gives the command in words with its send and arrival time. A delayed rejection uses the error Feedback (role alert) with the reason. The quote message for a delayed quote is an info Feedback. |
| Changes to contracts or ADRs | Optional `latencyMs` (100 to 5000) in scenario v2; `RunSnapshot` gains `latencyMs`, `pending`, `delivered` and `dropped`; `createGameAdapter(api, state, { latencyMs })`; `GameMode.latencyMs`; `Debrief.queueLosses` and `Debrief.delay`. New scenarios S07 (mode `rival`) and S08 (mode `latency`), version 1. Engine, engine scenario v1 and run records are unchanged. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
