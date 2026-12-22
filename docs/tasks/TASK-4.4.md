# TASK-4.4 — Shock and liquidity scenarios S05–S06

| Field | Value |
|---|---|
| **ID** | `TASK-4.4` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.1](./TASK-4.1.md), [TASK-1.5](./TASK-1.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Teach reactions to sudden and thin-market changes.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.4.1** — Build S05 Breaking News with scheduled latent-value shock.
- [x] **4.4.2** — Build S06 Liquidity Drought with sparse depth and spreads.
- [x] **4.4.3** — Include explanatory freeze/review checkpoints in guided mode.
- [x] **4.4.4** — Verify both use same engine as free play.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Shock appears at the configured time.
- [x] Low liquidity alters fill opportunities predictably.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Shock appears at the configured time.
- **Verification 2:** Low liquidity alters fill opportunities predictably.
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
| Files changed | content/scenarios/scenario-S05.json and scenario-S06.json (new); specs/schemas/scenario-v1 and v2 (optional agent overrides, optional checkpoints); src/core/types/scenario.ts, src/core/sim/run.ts, src/core/agents/agents.ts (overrides); src/content/scenarios.ts and scripts/contract_validator.py (checkpoint and override rules); src/app/sessionClock.ts (checkpoint holds); src/features/play/{modes.ts, RunScreen.tsx, RoundControls.tsx}; tests in src/app, src/core/agents, src/content, src/test and scripts/tests; docs/scenarios/S05.md and S06.md; lessons L03 and L16 relinked; SCENARIO_AUTHORING, DATA_CONTRACTS, AGENT_AND_MARKET_MODELS. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (859 tests), `npm run build`, `npm run test:e2e` (34 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (50 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way, my first S06 used only fewer customers, and a test showed its book was exactly as deep and wide as Classic, so I added the optional per-group maker spread and size overrides to make depth and spreads really thinner. |
| Scenario/fixture or E2E evidence | Shock at the configured time: the S05 reveal-free run and its tests see the headline at 0:40 and 1:20; the guided-practice browser test holds the clock at 0:40 with the review text and the headline in the event log, then at 0:50. Liquidity: on eight seeds the same tight quote always fills less in S06 than in Classic on the same seed, and the average best-price spread is wider (the S06 market maker quotes 8 ticks away in at most 2 units). Same engine as free play: for S05 and S06 a run link played through the game adapter and the baseline harness give identical event and result digests for the same seed. Checkpoints never change results: the same actions with and without checkpoints give identical digests; the timed clock ignores them. S05 balance: reacting to news never fills in the 10 s after a headline, ignoring it does on some seeds, and reacting does better on most seeds. Agent overrides: applied only to their group; the engine refuses a spread on a noise taker or values out of range; existing scenarios and the 100 golden replays are unchanged. |
| Security/accessibility notes | The review appears inside the Session clock panel as an info message with the time and title; it never blocks controls, and the player continues with the same buttons. Keyboard and screen-reader flow is unchanged. |
| Changes to contracts or ADRs | Optional `checkpoints` in scenario v2; optional `halfSpreadTicks` (makers) and `maxOrderQuantity` per agent group in scenario v1 and v2, accepted by the engine; `ClockPolicy.checkpoints`, `ClockState.checkpoint`, `GameMode.checkpoints`. New scenarios S05 (mode `news`) and S06 (mode `drought`), version 1. Engine behaviour for existing scenarios unchanged. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
