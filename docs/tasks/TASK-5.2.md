# TASK-5.2 — Deterministic MCQ and numeric grading

| Field | Value |
|---|---|
| **ID** | `TASK-5.2` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-5.1](./TASK-5.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Score objective answers without using generative AI.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.2.1** — Implement keys for single/multi select and partial-credit policy.
- [x] **5.2.2** — Implement numerical evaluator using safe declarative operations only.
- [x] **5.2.3** — Define absolute/relative tolerance and unit handling.
- [x] **5.2.4** — Avoid eval and handle NaN/infinity/invalid input.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Numerical boundary cases pass.
- [x] Each answer option yields accurate feedback.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Numerical boundary cases pass.
- **Verification 2:** Each answer option yields accurate feedback.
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
| Files changed | src/content/grading.ts (partial credit `choiceScore`, `allowedError`, `parseNumericAnswer`, stricter `parseTypedNumber`, feedback); src/content/schema.ts (`NumericAnswer` with optional `relativeTolerance`, unit pattern); specs/schemas/question-v2.schema.json; src/features/academy/CheckQuestion.tsx (partly-right state, feedback lines, per-option list, unit errors); global.css; tests in src/content/grading.test.ts and src/features/progress/ProgressScreen.test.tsx; docs/DATA_CONTRACTS.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1067 tests), `npm run build`, `npm run test:e2e` (36 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (52 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: the TASK-5.1 snapshot test expected no `score` field and the old Q004 component test expected the explanation directly after 'Correct.'; both updated for the new fields and feedback line. A first draft read the grading source with node:fs, which the content tests cannot type; it now imports the source with Vite's `?raw`. |
| Scenario/fixture or E2E evidence | Numeric boundaries: with 2.5 +/- 0.25, 2.25, 2.5 and 2.75 are right and 2.2499, 2.7501 and -2.5 are wrong; zero tolerance is exact (2.000001 wrong) while 0.1 + 0.2 still equals 0.3; relative tolerance 1% of 10,000 accepts 9,900 and 10,100 but not 10,101; with both tolerances the wider applies. NaN, both infinities and 2e12 are graded wrong with score 0 and the line 'That is not a usable number.', never an error. Typed answers: '0.4', '0.4 ticks', '1 Tick' and '12,500 units' parse; '0.4 cents' is the wrong unit; 'four', '1e3 ticks', 'Infinity', 'NaN', '2+2', '1 000', '1,2', '1234,567', '(5)' and '0x10' are not numbers; nothing is evaluated (a test reads the grading source and finds no eval or Function constructor). Partial credit: with right answers A and B, {A,B}=1, {A}=0.5, {A,B,C}=0.5, {A,C}=0, all four=0, none=0, a repeated or unknown id=0; only a full answer is recorded as correct in progress. Feedback: for each of the 27 shipped choice questions, choosing each option alone yields the right correct flag and per-option chosen/isAnswer for every option; numeric feedback says too high or too low and flags sign and factor-of-ten slips; order feedback names the wrong price direction, side, quantity or order type. Component tests show 'Partly right.' with the per-option list, the wrong-unit error, and full credit after fixing the answer. |
| Security/accessibility notes | Feedback stays in the existing status region; per-option verdicts are a labelled list with full sentences, so the result is not conveyed by colour; unit and number errors are linked to the input with aria-describedby. |
| Changes to contracts or ADRs | Numeric answers may add `relativeTolerance`; `unit` must be lower-case letters or `%`. `AttemptSnapshot` gains `score`; `GradeResult` gains `feedback` and `options`. New exports `choiceScore`, `allowedError`, `parseNumericAnswer`, `MAX_TYPED`. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Numeric grading checks units, magnitude and tolerance, never guesses from formatted strings.
- [ ] Validate MCQ correctness and duplicate option ids.

These items are mandatory acceptance obligations, not optional suggestions.
