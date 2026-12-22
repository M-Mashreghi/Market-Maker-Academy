# TASK-3.4 — Levels 5–6: risk and dynamic markets

| Field | Value |
|---|---|
| **ID** | `TASK-3.4` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.3](./TASK-3.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Explain adverse selection and risk in changing markets.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.4.1** — Author 3 lessons on inventory, drawdown and mark-to-market.
- [x] **3.4.2** — Author 3 lessons on news, volatility and order flow.
- [x] **3.4.3** — Include what-if comparisons before/after a shock.
- [x] **3.4.4** — Teach why spread capture may coexist with negative P&L.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] All six lessons have meaningful exercises.
- [x] No lesson implies simulated return is a real prediction.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** All six lessons have meaningful exercises.
- **Verification 2:** No lesson implies simulated return is a real prediction.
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
| Files changed | Content: content/lessons/lesson-L13..L18.json, content/questions/question-Q014..Q019.json, course and glossary (8 new terms). Tests: src/content/curriculum.test.ts (levels 5 and 6, honest-claims scan), e2e/academy.spec.ts. One commit on `main` with all four subtasks (the lessons share the course and glossary files), then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (756 tests), `npm run build`, `npm run test:e2e` (29 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (35 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | Every exercise runs the real engine or matching code: L13 recomputes cash and equity by hand from the sandbox fills and matches the engine; L14 is refused at size 16 and accepted at 15 in Volatility Storm; L15 shows a real early sale at 10,002 followed by a rise to 10,058 (markout -112); L16 runs the same seed and quote to 40 s (before the 45 s downgrade, worth +8) and to 60 s (worth -49 after capturing a spread: the spread-capture-with-loss case); L17 compares price movement in a calm and a volatile market; L18 uses the queue book. `curriculum.test.ts` checks each of these numbers against the lesson text. It caught one wrong example in my own L18 draft (a buy of 5 cannot reach 10,003 when 7 units wait at 10,002), which I fixed. A scan rejects promises of profit or real-world prediction in all lessons and questions. |
| Security/accessibility notes | Lessons with two labs give each its own titled section. The L15 lab uses the Informed Traders market but shows only public prices and your own fills; the informed value is never shown. L16 states that the runs are not a forecast for any real asset. |
| Changes to contracts or ADRs | Glossary content version 4 and course version 4 (data only). No schema, engine or ADR change. |
| Remaining blockers | None. Content stays at `technical_review` until a second human reviewer signs it. Two sandbox labs on one page share the group name "Market sandbox"; their section headings tell them apart. |
| Review / completion date | 2026-12-22 |
