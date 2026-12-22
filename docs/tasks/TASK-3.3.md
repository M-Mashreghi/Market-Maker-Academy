# TASK-3.3 — Levels 3–4: quoting and order book

| Field | Value |
|---|---|
| **ID** | `TASK-3.3` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.2](./TASK-3.2.md), [TASK-2.7](./TASK-2.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Explain two-sided quoting and execution mechanics.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.3.1** — Author 3 lessons on quoting, size and spread capture.
- [x] **3.3.2** — Author 3 lessons on limit/market orders, depth and queue priority.
- [x] **3.3.3** — Visualize aggressive crossing and partial fills.
- [x] **3.3.4** — Create two linked exercises using the true matching engine.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Six lessons have checks and passing samples.
- [x] Examples match engine execution order.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Six lessons have checks and passing samples.
- **Verification 2:** Examples match engine execution order.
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
| Files changed | Labs: src/features/academy/labs/{orderTrace.ts, OrderTraceLab.tsx, LabBlock.tsx} with labMath and labsUi tests (limit orders, the time queue, cancels, book before and after). Contracts: `order_trace` lab parameters `limitTicks` and `book` in specs/schemas/lesson-v2.schema.json, scripts/contract_validator.py, src/content/schema.ts and docs/DATA_CONTRACTS.md, with a Python test. Content: content/lessons/lesson-L07..L12.json, content/questions/question-Q008..Q013.json, course and glossary (9 new terms). Tests: src/content/curriculum.test.ts, e2e/academy.spec.ts. Two commits on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (748 tests), `npm run build`, `npm run test:e2e` (28 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (35 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | `src/content/curriculum.test.ts` recomputes every number in the L07 to L12 worked examples and answer keys. The order examples (crossing limit buy of 8 at 10,003; queue of Trader A, you, Trader B; limit buy of 5 at 10,002 then cancel) run through the engine's own `submitOrder` and `cancelOrder`, so they match engine execution order by construction. The L07 lab seed is checked to fill both sides of the narrow quote and fewer with the wide one. The two linked exercises are L10 and L12: each lab reproduces its worked example and its check question (Q011, Q013) is verified against the engine result. Browser tests use the queue toggle and the cancel button. |
| Security/accessibility notes | Book tables have captions and column headers, and the queue column lists orders first in line first. Order side and type are radio groups; the cancel is a real button that names how many units it removes; results are in a status region. No hidden information is involved: the labs use fixed public books. |
| Changes to contracts or ADRs | Lesson v2 `order_trace` gains two optional parameters (`limitTicks` 9,990 to 10,010; `book` `levels` or `queue`), recorded in DATA_CONTRACTS.md. No ADR: no engine, storage or network change. |
| Remaining blockers | None. As in TASK-3.2, the content is at `technical_review`; no second human reviewer has signed it. |
| Review / completion date | 2026-12-22 |
