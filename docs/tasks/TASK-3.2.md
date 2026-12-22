# TASK-3.2 — Levels 1–2: basics and fair value

| Field | Value |
|---|---|
| **ID** | `TASK-3.2` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.1](./TASK-3.1.md), [TASK-2.7](./TASK-2.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Teach essential terms and probabilistic pricing.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.2.1** — Author 3 lessons on bid/ask, spread and liquidity.
- [x] **3.2.2** — Author 3 lessons on expected value, probability and conditional value.
- [x] **3.2.3** — Make at least 4 manipulable examples and 6 practice questions.
- [x] **3.2.4** — Map every lesson to one practice activity.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Six lessons reviewed for correct mathematics.
- [x] Beginner can reach short game from lessons.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Six lessons reviewed for correct mathematics.
- **Verification 2:** Beginner can reach short game from lessons.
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
| Files changed | Labs: src/features/academy/labs/{orderTrace.ts, expectedValue.ts, OrderTraceLab.tsx, ExpectedValueLab.tsx, LabBlock.tsx, MarketSandboxLab.tsx} with labMath, labs and labsUi tests. Content: content/lessons/lesson-L02..L06.json, content/questions/question-Q002..Q007.json, content/course-academy.json and content/glossary-terms.json (11 new terms). Tests: src/content/curriculum.test.ts, src/content/schema.test.ts, e2e/academy.spec.ts. Two commits on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (737 tests), `npm run build`, `npm run test:e2e` (27 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (34 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | Mathematics review is automated: `src/content/curriculum.test.ts` recomputes every number in the worked examples and answer keys of L01 to L06 with the same code the labs use (the order trace runs the real matching engine; expected values are exact fractions) and fails if the lesson text disagrees. Four manipulable labs (spread, order trace, expected value with signals, engine sandbox) and seven check questions. Every lesson has one practice game whose scenario is playable. Browser tests open L03, L04 and L06, use each lab and start the practice game from L06. |
| Security/accessibility notes | The order trace book is a captioned table with column headers; side choice is a radio group; the expected-value lab uses labelled number fields, a fieldset per die face and a status region with an explained message for impossible input. The L06 sandbox uses the Informed Traders scenario but shows only public results (your fills and the public market price), never the informed trader's value. |
| Changes to contracts or ADRs | Glossary content version 2 and course version 2 (data only). `MarketSandboxLab` now also reports what your trades are worth at the final public price. No schema or engine change. |
| Remaining blockers | None. The mathematics review is by automated recomputation and my own reading; no second human reviewer has signed the content, so the lessons stay at `technical_review` rather than `approved`. |
| Review / completion date | 2026-12-22 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Require L01-L06 precise exercises and correct math; integrate with S01 and S02.
- [ ] Do not conflate quote width, profit capture and execution probability.

These items are mandatory acceptance obligations, not optional suggestions.
