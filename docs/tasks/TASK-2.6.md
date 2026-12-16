# TASK-2.6 — Trade tape, inventory and event feedback

| Field | Value |
|---|---|
| **ID** | `TASK-2.6` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.4](./TASK-2.4.md), [TASK-2.5](./TASK-2.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Explain visible consequences of player actions.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.6.1** — Render fills, cancels, rejects and event timeline.
- [x] **2.6.2** — Display cash, inventory, mark price and equity.
- [x] **2.6.3** — Distinguish player trades from external agents.
- [x] **2.6.4** — Provide plain-language risk alerts and tooltips.
- [x] **2.6.5** — Link each fill to its source order.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Displayed portfolio matches engine snapshot after each fill.
- [x] No hidden market information shown before reveal.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Displayed portfolio matches engine snapshot after each fill.
- **Verification 2:** No hidden market information shown before reveal.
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
| Files changed | src/features/account/{account.ts, timeline.ts, AccountPanel.tsx, TradeLog.tsx, Term.tsx} and tests; src/features/desk/TradingDesk.tsx (cancel buttons); src/features/play/RunScreen.tsx; src/styles/global.css. One commit on `main` with all five subtasks, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (649 tests), `npm run build`, `npm run test:e2e` (21 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | In all three modes, with quotes refreshed every 5 seconds of market time, the fill table's running cash and inventory equal the engine portfolio at every check, the rendered panel matches after every new fill, and the final equity and P&L equal `RunResult.valuation`. A run with maker and taker fees reconciles too. Every fill resolves to the event that accepted its order. |
| Security/accessibility notes | Tests confirm that the rendered account and log contain no fair value, private headline or agent id, even after the end. Explanations open with a button (touch and keyboard) and close with Escape. Signs and words carry gain, loss and side, not color. |
| Changes to contracts or ADRs | None. Trades between other traders are inferred from changes in the public last price, so two such trades in a row at one price show as one; the log has no event number for them. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-16 |
