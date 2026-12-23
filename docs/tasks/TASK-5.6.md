# TASK-5.6 — Launch question set and grading audit

| Field | Value |
|---|---|
| **ID** | `TASK-5.6` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-5.4](./TASK-5.4.md), [TASK-5.5](./TASK-5.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Deliver a trustworthy general-purpose assessment catalog.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.6.1** — Author at least 60 distinct questions across eight levels.
- [x] **5.6.2** — Review every solution, distractor and numerical tolerance.
- [x] **5.6.3** — Create deterministic fixtures for exam variants.
- [x] **5.6.4** — Add content linter for duplicates and missing skill coverage.
- [x] **5.6.5** — Provide reviewer checklist for updates.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] 60 valid keyed questions pass content checks.
- [x] Every level has knowledge and application coverage.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** 60 valid keyed questions pass content checks.
- **Verification 2:** Every level has knowledge and application coverage.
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
| Files changed | content/questions: Q030 to Q061 added (32 questions; 61 in total) and `assesses`/`categories` added to all; content/lessons: new check question links (every lesson now has 2 or 3); specs/schemas/question-v2.schema.json and src/content/schema.ts (`assesses`, `categories`); scripts/question_lint.py (new) with scripts/tests/test_question_lint.py, wired into scripts/verify_examples.py; scripts/contract_validator.py; src/content/questionBank.test.ts (new); src/features/exams/quizzes.ts (`quizVariant`), screens.tsx and QuizSession.tsx (variant per attempt, stated in the rules); src/test/quiz-variants.test.ts with pinned src/test/quiz-variants.json; docs/QUESTION_REVIEW_CHECKLIST.md (new), docs/ASSESSMENT_PROTOCOL.md, docs/DATA_CONTRACTS.md, docs/CURRICULUM_AUDIT.md (matrix regenerated); test updates for the larger bank. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1154 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: a key-leak test matched the word 'explanation' in Q059's prompt; it now looks for the JSON key `"explanation"`. Tests that assumed the old question counts (quiz of 5, skill evidence lists, a course fixture missing the new Q030) and label queries that now matched two hidden order forms were updated; the curriculum matrix was regenerated for the new links. |
| Scenario/fixture or E2E evidence | 61 valid keyed questions pass the schema, the TS and Python validators and the new linter (`python scripts/question_lint.py`: 61 questions, every lesson and skill covered, knowledge and application on every level, categories calculation 30, market_event 11, risk_misconception 14). Every level has both knowledge and application questions (checked in Python and TS). Keys reviewed: each computed key is recomputed independently in `questionBank.test.ts` from the numbers in the prompt (midprice, book walk, equity, drawdown, average move, reference bid, reservation price, risk width, mean, capture, expected value, queue share, markout), the order-entry key accepts the market sell of 4 and refuses a limit order, a wrong size and a buy; tolerances follow the linter rules (0 for whole ticks and units, at most 25% for decimals); option texts are distinct. Variants: variant 0 is the authored order, variants 1 to 3 are seeded permutations pinned for all eight quizzes, each quiz has more than one distinct order, and the same answers score the same in every variant. Linter negatives: a duplicate prompt, a bank of 59, a lesson with one question, a level without knowledge questions, a missing category, a wrong difficulty, hints containing the answer (numeric and option text) and bad tolerances all fail with the reason. The browser quiz test now completes the 7-question Level 4 quiz including a market-order question. |
| Security/accessibility notes | No new UI controls; the quiz rules now say whether questions come in lesson order or a shuffled variant. New questions use plain words, units in every numeric prompt, and no information carried by colour. |
| Changes to contracts or ADRs | Question v2 gains required `assesses` and optional `categories`. New `quizVariant(quiz, variant)`; the quiz page uses the saved attempt count as the variant. New linter `scripts/question_lint.py` runs inside `python scripts/verify_examples.py`. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
