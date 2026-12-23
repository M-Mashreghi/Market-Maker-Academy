# TASK-5.1 — Question bank and assessment schema

| Field | Value |
|---|---|
| **ID** | `TASK-5.1` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.1](./TASK-3.1.md), [TASK-0.3](./TASK-0.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Make questions reusable and verifiably gradable.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.1.1** — Define MCQ, multi-select, numerical and action-based question types.
- [x] **5.1.2** — Support hints, explanations, source lesson and difficulty.
- [x] **5.1.3** — Add versioned question IDs and immutable attempt snapshots.
- [x] **5.1.4** — Validate no missing answer keys or impossible options.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Question schema rejects malformed choices.
- [x] Answer keys are not sent into untrusted evaluation paths.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Question schema rejects malformed choices.
- **Verification 2:** Answer keys are not sent into untrusted evaluation paths.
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
| Files changed | specs/schemas/question-v2.schema.json (new); content/questions: Q001-Q025 migrated to v2, Q026 (numeric), Q027 (multi-select), Q028 (order entry), Q029 (numeric) added and linked from lessons L04, L15, L10, L11; src/content/schema.ts (Question v2 types and validator); src/content/grading.ts (new: publicQuestion, gradeResponse, hintOf, parseTypedNumber); src/features/academy/CheckQuestion.tsx (channel, numeric and order inputs, hints); LessonPage.tsx; scripts/contract_validator.py (number type, question v2 rules); tests in src/content/grading.test.ts, curriculum.test.ts, ProgressScreen.test.tsx and scripts/tests; docs/DATA_CONTRACTS.md, CURRICULUM_AUDIT.md; global.css. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1033 tests), `npm run build`, `npm run test:e2e` (36 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (52 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: a Python test asserted the old rule that number types are unsupported; it now asserts that number is supported and that booleans and non-finite values are refused. My first message assertions in the new TS tests expected single problems where the object checker reports two (missing key plus the type's checks); those assertions now check containment. |
| Scenario/fixture or E2E evidence | Types: shipped questions now cover single_select, multi_select, numeric and action (order entry against a shown book), each with a version, a difficulty and a source lesson; hints are optional and default to none. Malformed choices are rejected in both validators: duplicate option ids or texts, a correct id that is not an option, a single_select with two correct ids, a multi_select with every option correct, too few options. Missing answer keys, keys of another type, a negative tolerance, a non-finite value, a crossed or unordered book, an impossible price or quantity range, a limit answer without a price range and a market answer with one are all rejected with the reason. Grading is correct and incorrect as expected for every type, including tolerance edges (0.45 accepted, 0.46 refused for 0.4 +/- 0.05), a marketable limit price refused, and a response of the wrong kind never correct. Attempt snapshots are deep-frozen, name the question id and version, clamp hintsShown to the hints that exist, and are detached from the response object. Answer keys stay out of views: for all 29 shipped questions the public question has no key, explanation, expected order or hint text, and the check-question component receives only the public question plus grade and hint functions. Component tests answer a numeric, an order-entry and a multi-select question and reveal hints one at a time; typed input that is not a number shows an error. |
| Security/accessibility notes | Numeric and order inputs have visible labels; an invalid number sets aria-invalid and an error message linked with aria-describedby; hints are a labelled list; the order book is a captioned table; the result is announced in the existing status region. |
| Changes to contracts or ADRs | Question schema v2 (`specs/schemas/question-v2.schema.json`) with `version`, `difficulty`, `hints`, and `numeric`/`action` types; the Python validator gains the JSON Schema type `number`. New module `src/content/grading.ts` (`PublicQuestion`, `QuestionResponse`, `AttemptSnapshot`, `gradeResponse`). `CheckQuestion` now takes a `channel` instead of a `question`. Question v1 remains accepted by the offline validator for the reference example. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
