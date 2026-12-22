# TASK-4.1 — Versioned scenario contract and loader

| Field | Value |
|---|---|
| **ID** | `TASK-4.1` |
| **Phase** | 4 — Ten scenario packs and editor contracts |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-1.8](./TASK-1.8.md), [TASK-2.7](./TASK-2.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Allow new challenges to be added with data files.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **4.1.1** — Define scenario JSON schema and presets with metadata.
- [x] **4.1.2** — Validate difficulty, ticks, agent settings, objectives and hidden info.
- [x] **4.1.3** — Create registry and scenario selector filters.
- [x] **4.1.4** — Embed schema version and seed in each run.
- [x] **4.1.5** — Document authoring and compatibility guarantees.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Malformed scenarios give actionable errors.
- [x] Adding one file registers a scenario without engine changes.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Malformed scenarios give actionable errors.
- **Verification 2:** Adding one file registers a scenario without engine changes.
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
| Files changed | specs/schemas/scenario-v2.schema.json; content/scenarios/scenario-S01.json, S04, S09 (moved out of code); src/content/{scenarios.ts, scenarioRegistry.ts} and tests; src/content/schema.ts (shared Checker); src/features/play/{modes.ts, runSetup.ts, RunScreen.tsx}; src/features/scenarios/ScenariosScreen.tsx and tests; src/app/screens.tsx; scripts/contract_validator.py and Python tests; docs/SCENARIO_AUTHORING.md, docs/DATA_CONTRACTS.md; e2e tests. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (792 tests), `npm run build`, `npm run test:e2e` (31 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (48 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way, my first Python rule hook never ran because an earlier branch caught every scenario; a test exposed it and the rules now run. Four tests that assumed the old mode order were updated: modes are now listed easiest first. |
| Scenario/fixture or E2E evidence | Malformed scenarios: TypeScript and Python tests check the same messages for a wrong schema version, a bad modeId, an out-of-range duration, an unexpected property, a negative fee, a start beyond the limit, a private headline in public text, a hidden-information scenario without reveal, a private shock without an informed trader, a beginner scenario with informed traders, a shock after the session, a price floor at zero, no takers and duplicate skill tags. Registry: adding a second file registers a new mode with no engine change; misnamed, duplicate-mode and invalid files are left out with reasons. The three shipped modes give the engine the same scenario fields as before (golden replays unchanged); only S01's title changed from "Your First Quote" to "Classic", with its version raised to 2. Browser test: the Scenarios screen filters to Informed Traders and starts a seeded run. |
| Security/accessibility notes | Filters are labelled native selects inside a fieldset; the match count is a status line; an empty result offers a reset button; each scenario is an article with an h2, its rules in a details element and a Play button that names the scenario. |
| Changes to contracts or ADRs | New scenario file schema v2 (DATA_CONTRACTS.md, SCENARIO_AUTHORING.md). Run metadata gains `scenarioSchemaVersion`. S01 version 1 to 2 (title). Fees are limited to 0 to 100 basis points because the engine rejects negative rates. No engine change and no ADR. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-22 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Conform to `specs/schemas/scenario-v1.schema.json`; validate size and semantic consistency.
- [ ] Define scenario metadata separate from hidden private signals.

These items are mandatory acceptance obligations, not optional suggestions.
