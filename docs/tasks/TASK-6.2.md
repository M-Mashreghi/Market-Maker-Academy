# TASK-6.2 — Performance analytics and risk metrics

| Field | Value |
|---|---|
| **ID** | `TASK-6.2` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.1](./TASK-6.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Calculate metrics that help users understand performance.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.2.1** — Implement equity curve, inventory path and maximum drawdown.
- [x] **6.2.2** — Calculate fill ratio with clearly defined denominator.
- [x] **6.2.3** — Calculate post-fill markouts at defined virtual horizons.
- [x] **6.2.4** — Report fees and realized vs mark-to-market effects.
- [x] **6.2.5** — Flag missing market data when metric unavailable.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Golden metric fixtures match hand calculations.
- [x] No divide-by-zero or misleading invented metric.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Golden metric fixtures match hand calculations.
- **Verification 2:** No divide-by-zero or misleading invented metric.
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
| Files changed | src/features/analytics/metrics.ts, fromRun.ts, MetricsPanel.tsx (new) with metrics.test.ts, MetricsPanel.test.tsx and fixtures/metrics-golden.json; src/features/result/ResultScreen.tsx (measures table after the profit sources); docs/SCORING.md (implemented measures). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1290 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. None: the hand-calculated values matched on the first run. |
| Scenario/fixture or E2E evidence | Golden fixture with hand calculations (written by hand, never regenerated; each step is commented in the test): equity path 3000, 2979, 3117, 3087, 3147, 3116, 3126, 3126, 3186; largest fall 31 from 0:11 to 0:12 (31/3147 of the high); inventory max 5 units, max change 3, time-weighted change 56000/30000; fill ratio 12/14 with the refused order outside the denominator; markouts at 1, 5, 10 and 30 s of 1, 7/4 and 7/3 ticks (160, 240 and 210 in money) with one and four fills too late; FIFO realized 130, open units 60, fees 4, profit 186, which equals final equity minus starting equity. Unavailable cases are named, not zero: no accepted orders, one point, a negative peak (no share), no history, a zero-length session, no fills; an idle real run gives no NaN, Infinity or null. For every game mode a quoting run gives profit or loss, fees and final position equal to the engine result, filled and accepted units equal to the debrief's counts, and the 10 s markout count equal to the debrief's. The debrief shows a table of every measure with its value and definition (jsdom test with the golden values and with missing data). |
| Security/accessibility notes | The measures are a captioned table with row headers inside a keyboard-focusable scroll region, so it does not overflow at 360 px; unavailable values are text, not blanks. |
| Changes to contracts or ADRs | New module `src/features/analytics` with `metricsOf`, `metricsOfRun` and `MARKOUT_HORIZONS_MS`; methodology in docs/SCORING.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] P&L must reconcile cash plus marked inventory; drawdown and markout signs tested.
- [ ] Never aggregate unnormalized P&L across heterogeneous scenarios.

These items are mandatory acceptance obligations, not optional suggestions.
