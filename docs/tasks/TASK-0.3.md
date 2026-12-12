# TASK-0.3 — Domain contracts and architecture decisions

| Field | Value |
|---|---|
| **ID** | `TASK-0.3` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.1](./TASK-0.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Freeze initial domain vocabulary and immutable data contracts.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.3.1** — Write ADRs for static-first architecture and deterministic engine.
- [x] **0.3.2** — Define Event, Order, Fill, Portfolio, Scenario, Quote contracts.
- [x] **0.3.3** — Specify prices as integer ticks and cash as integer minor units.
- [x] **0.3.4** — Specify adapter boundary between pure engine and UI.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Type contracts compile and have representative fixtures.
- [x] Architecture rules prohibit UI code in engine.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Type contracts compile and have representative fixtures.
- **Verification 2:** Architecture rules prohibit UI code in engine.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Verified on 2026-12-12 by execution agent.**

| Field | Execution agent entry |
|---|---|
| Implementation summary | Domain contracts in `src/core/types/` (branded units, LIMITS, orders, quotes, fills, portfolio/valuation, ScenarioDefinition, DomainEvent with visibility, error codes, EngineApi/PlayerAction/PublicRunView/RunResult) plus `GameAdapter` boundary in `src/app/adapter.ts`. ADR-0007 records units, checked-arithmetic overflow policy, `mma-sfc32-v1` PRNG encoding, information boundary and adapter boundary; ADR-0001/0002 accepted. Core purity enforced by ESLint rules and `src/test/core-boundary.test.ts`. |
| Files created/modified | src/core/types/{units,order,fill,portfolio,scenario,errors,events,engine-api,index,fixtures}.ts; src/core/types/contracts.test.ts; src/app/adapter.ts; src/test/boundary.ts; src/test/core-boundary.test.ts; eslint.config.js; docs/DECISIONS/ADR-0007.md (new); docs/DECISIONS/ADR-0001.md; docs/DECISIONS/ADR-0002.md; docs/ARCHITECTURE.md; docs/DATA_CONTRACTS.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 3 files / 29 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 3 Playwright tests); `python3 scripts/check_plan.py` (exit 0); `python3 scripts/verify_examples.py` (exit 0); `python3 scripts/check_governance.py` (exit 0); negative lint check: a temporary `src/core/types/zz-bad.ts` importing React and calling `Math.random()`/`Date.now()` made `npx eslint src/core --max-warnings 0` exit 1 with 4 errors (file then removed) |
| Test outputs / exit codes | All listed commands exited 0 except the intentional negative checks noted above. |
| Edge cases covered | S01 example and accounting golden checked against contracts; action kinds and seed/action-log limits checked against the run-manifest schema; fair value events must be private; LIMITS proven to need checked multiplication; boundary scanner rejects 10 forbidden source patterns and ignores comments. |
| Documentation updated | docs/DECISIONS/ADR-0007.md, ADR-0001, ADR-0002, docs/ARCHITECTURE.md, docs/DATA_CONTRACTS.md |
| Remaining risks / blockers | Runtime constructors/validators for branded units are TASK-1.1; PRNG implementation and pinned vectors are TASK-1.2. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [x] Define `PriceTicks`, `tickValueMinor`, `CashMinor`, `OrderId`, `ActorId`, and domain event schemas explicitly.
- [x] Specify engine/public DTO information boundary and domain error codes.
- [x] Decide integer overflow and stable PRNG encoding before feature implementation.

These items are mandatory acceptance obligations, not optional suggestions.
