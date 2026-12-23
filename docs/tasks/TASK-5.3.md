# TASK-5.3 — Quiz experience, hints and review

| Field | Value |
|---|---|
| **ID** | `TASK-5.3` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-5.2](./TASK-5.2.md), [TASK-2.1](./TASK-2.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Make tests accessible, informative and fast.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.3.1** — Build assessment entry, question navigator and progress view.
- [x] **5.3.2** — Support keyboard selection and explicit submit confirmation.
- [x] **5.3.3** — Hide solutions until the attempt is submitted.
- [x] **5.3.4** — Show post-submit feedback and option explanations.
- [x] **5.3.5** — Provide accessibility for math and timer announcements.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] No solution leaks before submit.
- [x] E2E covers completing and reviewing quiz.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** No solution leaks before submit.
- **Verification 2:** E2E covers completing and reviewing quiz.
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
| Files changed | src/features/exams/ (new: quizzes.ts, QuizSession.tsx, screens.tsx, timerAnnouncement.ts and their tests); src/app/screens.tsx (exams routes); src/content/progress.ts (`quizzes` record, `quizOf`, `recordQuiz`); src/content/grading.ts (unanswered grading, `describeResponse`); src/features/academy/CheckQuestion.tsx (shared `QuestionInput`, `HintList`, `OptionFeedbackList`, numeric format hint); global.css; e2e/quiz.spec.ts; src/app/screens.test.tsx; docs/DATA_CONTRACTS.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1077 tests), `npm run build`, `npm run test:e2e` (37 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (52 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: two Level 4 questions share option texts ('None', '1 unit'), so label queries found hidden duplicates; the tests now query radios by role, which skips hidden questions. The route screen test required a status message on every screen; the exams list now shows real quizzes instead, so it joins Play and the Academy as exceptions. I also ran a formatter once through npx, which fetched it from the npm registry into the npx cache; nothing was added to the project. |
| Scenario/fixture or E2E evidence | Entry and navigation: `#/exams` lists eight quizzes (one per level, every shipped question in exactly one quiz, in lesson order) with the saved best; a quiz opens on its rules and past scores, then shows a numbered navigator with answered state, `aria-current` on the current question, a progress bar and 'N of M answered', and Previous/Next. Answers survive navigation and the confirmation step (all questions stay mounted). Keyboard: radios move with arrow keys, buttons work with Enter and Space, and focus moves to the heading of each new question, the confirmation and the review. Submit needs an explicit second step naming how many questions are unanswered; 'Keep working' returns with typed answers intact. No solution leaks before submit: component and browser tests check that no explanation text is on the page before submit or during confirmation, and the view holds only answer-free channels. Review shows score and percentage, counts of fully right, partly right and unanswered, and for each question the verdict, the answer in words, specific feedback, per-option verdicts, the explanation and a link back to its lesson. Saved: the quiz score (attempts, best, last) and per-question attempts for answered questions only; retake starts clean. Math and timer accessibility: numeric inputs carry a linked format hint; `timerAnnouncement` announces only whole minutes, 30 s, 10 s and time up (for the timed exam in TASK-5.4). The browser test completes the Level 4 quiz by keyboard and pointer, sees the invalid-number message, confirms with one unanswered question, gets 4 of 5 points (80%), and finds 80% saved after a reload. |
| Security/accessibility notes | Navigator buttons say 'Question N, answered/not answered'; current question uses aria-current=step; progress bar is labelled; headings receive focus on each step; the confirmation is a labelled region; review verdicts are words, not colours; the format hint is linked with aria-describedby. |
| Changes to contracts or ADRs | Progress record version 1 gains an additive optional `quizzes` map (validated, bounded); `ProgressStore` gains `quizOf` and `recordQuiz`. `gradeResponse` accepts a null response (unanswered). Routes `exams` and `exam` now render real content; quiz ids are `level-1` to `level-8`. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
