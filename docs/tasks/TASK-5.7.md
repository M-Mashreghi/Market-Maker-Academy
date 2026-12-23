# TASK-5.7 — Assessment coverage and grader adversarial audit

| Field | Value |
|---|---|
| **ID** | `TASK-5.7` |
| **Phase** | 5 — Objective assessment and skill tracking |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-5.6](./TASK-5.6.md), [TASK-3.7](./TASK-3.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Ensure meaningful knowledge evaluation rather than untested answers.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **5.7.1** — Audit question counts and lesson skill coverage.
- [x] **5.7.2** — Independently recompute all numeric question solutions.
- [x] **5.7.3** — Test MCQ duplicate/ambiguous options and grading.
- [x] **5.7.4** — Test numeric tolerance and invalid entries.
- [x] **5.7.5** — Verify browser-only answer secrecy limitations disclosed.
- [x] **5.7.6** — Add accessibility tests for review/hint flows.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] At least 60 validated and technically reviewed questions.
- [x] No invalid answer key or unbounded input.
- [x] All listed subtasks verified; no design or test shortcuts.

## 6. Test strategy
- Relevant unit / integration / Playwright test commands and exact observed exit codes.
- `python scripts/check_plan.py` and `python scripts/verify_examples.py`.
- Add at least one negative/edge test; no fabricated evidence.

## 7. Anti-goals and risks
- No arbitrary code execution, unverified global ranking, real-money routing or mandatory remote service.
- Do not treat a document or mockup as a working product.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | src/content/graderAudit.test.ts (new), src/content/grading.ts (`MAX_INPUT_LENGTH` 32 for typed answers, choice lists longer than the options score 0), src/content/schema.ts and scripts/contract_validator.py (`optionKey`: option texts that differ only in case, spacing or punctuation are duplicates; signs and decimal points stay significant), src/features/academy/CheckQuestion.tsx (inputs stop at 32 characters; `HintList` moves focus to the list when the last hint replaces its button) with src/features/academy/CheckQuestion.test.tsx (new), src/features/exams/QuizSession.tsx (`ANSWER_SECRECY` in the rules) and screens.tsx, src/features/exams/QuizSession.test.tsx, e2e/quiz.spec.ts, docs/ASSESSMENT_PROTOCOL.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1168 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first near-duplicate key dropped '+' and '-' and so flagged three shipped questions whose options differ only by sign; the key now keeps signs and decimal points. |
| Scenario/fixture or E2E evidence | 5.7.1: 61 questions, at least 2 per lesson and per skill tag, knowledge and application on every level, 30/11/14 per category: checked by `python scripts/question_lint.py` (inside verify_examples) and by `questionBank.test.ts`. 5.7.2: every computed key recomputed from the prompt's numbers in `questionBank.test.ts` (TASK-5.6) and re-run here. 5.7.3: over every shipped question, only the key scores on single select; choosing all options, none, duplicates, an unknown id or 10,000 copies scores 0; selecting all on multi select never earns full credit; a response of the wrong kind scores 0 without throwing; near-duplicate option texts are refused by both validators while '-8 ticks' and '+8 ticks' stay distinct (the stricter check first flagged Q016, Q043 and Q058 for exactly that, so signs are now kept); the public question never carries key, explanation or tolerance. 5.7.4: for every numeric question the key and both tolerance edges score 1 and just outside scores 0; NaN, infinities and values beyond 1e12 score 0; typed entries accept units, separators and signs and refuse words, exponents, hex, two numbers, fractions, percent signs, markup, a wrong unit and anything over 32 characters. 5.7.5: the quiz rules and the exams page say the answers ship inside the app and are not protected against cheating (unit and browser test). 5.7.6: jsdom tests for a labelled hints list, focus staying on the hint button and moving to the list after the last hint, results in a status region naming chosen and right options in words, the explanation absent before checking, a labelled numeric field with an attached error and a 32-character limit, the quiz rules disclosure and the variant line. |
| Security/accessibility notes | Focus no longer falls to the page body when the last hint removes the hint button. Numeric and order fields have a 32-character limit. The secrecy notice is plain text in the rules list. |
| Changes to contracts or ADRs | Typed answers over 32 characters are not read. Duplicate option texts are compared after normalization in both validators. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
