# TASK-2.3 — Accessible bid/ask quote editor

| Field | Value |
|---|---|
| **ID** | `TASK-2.3` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.2](./TASK-2.2.md), [TASK-1.8](./TASK-1.8.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Let a player intuitively set two-sided prices and sizes.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.3.1** — Build bid/ask price input and spread/skew controls.
- [x] **2.3.2** — Show midpoint, ticks, spread and projected exposure.
- [x] **2.3.3** — Display invalid quote feedback before submission.
- [x] **2.3.4** — Support keyboard, touch and precision-safe parsing.
- [x] **2.3.5** — Post typed action to engine adapter.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Crossed quote and off-tick input blocked visibly.
- [x] Submitted order matches displayed exact price.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Crossed quote and off-tick input blocked visibly.
- **Verification 2:** Submitted order matches displayed exact price.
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
| Files changed | src/features/desk/{quote.ts, QuoteEditor.tsx, QuoteSummary.tsx, QuoteProblems.tsx, TradingDesk.tsx} and tests; src/app/gameAdapter.ts and gameAdapter.test.ts (GameAdapter implementation, `submitQuote`); src/shared/ui/NumberInput.tsx (optional parser, arrow-key `step`, normalize on blur); src/features/play/RunScreen.tsx (live view through the adapter); e2e/quote-editor.spec.ts; src/styles/global.css. Commits on `main`: 540c1b5 (2.3.1), 3335e58 (2.3.2), ad848a8 (2.3.3), 2042811 (2.3.4), 7d5dfaa (2.3.5), 03f977d (fix), then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (596 tests), `npm run build`, `npm run test:e2e` (20 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Failure on the way: 2042811 added a test with literal Arabic-Indic digit characters, which `check_plan.py` rejects (exit 1); the per-commit gate does not run the plan check, so it was found at the full gate and fixed in 03f977d. |
| Scenario/fixture or E2E evidence | Crossed and locked quotes, off-tick decimals, exponents, hex, signs, grouping, full-width and Arabic-Indic digits, negatives and unsafe integers are blocked with visible messages; Submit is disabled with the reason as its description. Exact cash boundary (20,000 vs 19,999 minor units) and inventory/limit boundaries tested. Submitted orders carry exactly the displayed prices and size (unit and e2e: book and open orders show 9996/10005 x 3); a rejected ask cancels the bid. On a 360px touch screen every editor control is at least 44x44 px. |
| Security/accessibility notes | All values come from the player view; no hidden data. Labelled inputs with units, errors linked by `aria-describedby`, arrow keys step values, messages in text not color. |
| Changes to contracts or ADRs | `GameAdapter` now implemented (`createGameAdapter`); a quote is two limit orders (bid then ask) with order ids `q<n>-bid` / `q<n>-ask`. `NumberInput` gained optional `parse` and `step` props. |
| Remaining blockers | The market clock does not advance yet, so orders never fill in the UI (TASK-2.5 round controls). |
| Review / completion date | 2026-12-12 |
