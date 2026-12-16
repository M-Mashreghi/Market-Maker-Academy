# TASK-2.4 — Price chart and market depth view

| Field | Value |
|---|---|
| **ID** | `TASK-2.4` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.3](./TASK-2.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Render an understandable changing market without visual overload.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.4.1** — Create responsive synthetic price history chart.
- [x] **2.4.2** — Render aggregated bid/ask levels with quantities.
- [x] **2.4.3** — Highlight best bid/ask, player's orders and recent fills.
- [x] **2.4.4** — Offer text equivalents and accessible summaries.
- [x] **2.4.5** — Throttle UI rendering but not simulation calculations.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Depth display equals engine snapshot.
- [x] Chart stays responsive with long event histories.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Depth display equals engine snapshot.
- **Verification 2:** Chart stays responsive with long event histories.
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
| Files changed | src/app/{adapter.ts, gameAdapter.ts} (`RunSnapshot`, `MarketSample`, `advanceTo`); src/features/market/{series.ts, PriceChart.tsx, depth.ts, DepthView.tsx} and tests; src/features/play/RunScreen.tsx; src/styles/{tokens,global}.css (chart mark tokens); e2e/quote-editor.spec.ts. Commits on `main`: 82c0723 (price fix found on the way), 67bda1f (2.4.1), b8f6ffa (2.4.2-2.4.5), then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (618 tests), `npm run build`, `npm run test:e2e` (20 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | The rendered depth table equals the engine view at 13 times in each of the three modes. A 50,000-step history is thinned to at most five points per time bucket (240 buckets) while keeping extremes, gaps and both ends. Advancing in one call or in 24 pieces gives the same events, and one call notifies React once. Screenshots checked at 900 px light and 375 px dark with no horizontal overflow. |
| Security/accessibility notes | Samples come only from the player view; fair value is never read. The chart is a keyboard-readable slider with a summary sentence and a table; buy and sell fills differ by shape, not only color. Light and dark chart colors passed a color-blind separation check. |
| Changes to contracts or ADRs | `GameAdapter` gained `getSnapshot` and `advanceTo`. The "Market now" panel became "Market depth". Informed Traders is now scenario S04 version 2 without the `inventory_maker` agent (docs/ENGINE_ASSUMPTIONS.md). |
| Remaining blockers | None for this task. The `inventory_maker` agent still needs an engine fix before a Phase 4 scenario uses it. The clock has no controls in the UI until TASK-2.5. |
| Review / completion date | 2026-12-16 |
