# TASK-5.4 — Timed decision-making examination

| Field | Value |
|---|---|
| **ID** | `TASK-5.4` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-5.3](./TASK-5.3.md), [TASK-4.1](./TASK-4.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Measure applied market making under a fixed scenario.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.4.1** — Create timed exam rules distinct from practice pause mode.
- [x] **5.4.2** — Capture action log, seed and time budget.
- [x] **5.4.3** — Score against risk and strategy baseline, not just absolute P&L.
- [x] **5.4.4** — Provide detailed debrief only after ending exam.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Timer uses virtual/run event policy consistently.
- [x] Same decisions replay into same score.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Timer uses virtual/run event policy consistently.
- **Verification 2:** Same decisions replay into same score.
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
| Files changed | src/features/exams/decisionExams.ts (new: exam definitions, reference policy, attempt record, replay, scoring), DecisionExamSession.tsx (new), screens.tsx (decision exams table and route), tests decisionExams.test.ts and DecisionExamSession.test.tsx; src/app/referencePolicies.ts (moved from src/test/scenarioPolicies.ts, which now re-exports it); src/features/play/RunScreen.tsx (shared `DeskPanels`); src/features/play/RoundControls.tsx (timed help text); e2e/quiz.spec.ts (timed exam test); docs/ASSESSMENT_PROTOCOL.md, docs/DATA_CONTRACTS.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1084 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (52 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: my first browser test tried to quote before starting the clock, but the book is empty at time 0, so the quote buttons are disabled; the test now starts the clock first, and I removed the rules sentence that said orders could be placed before the start. |
| Scenario/fixture or E2E evidence | Rules distinct from practice: the exam desk uses the timed clock, so there is no Pause button after start, no 'Play one round', no review checkpoints and no coach; the rules screen says so before the start. Timer: the countdown shows virtual time left and announces only 2 minutes, 1 minute, 30 seconds, 10 seconds and time up (a component test with a fake timer sees '1 minute left.' and '30 seconds left.'); real elapsed time only drives the clock. Record: scenario id and version, engine version, fixed seed, 120 s budget, end time, full action log and final result digest; the engine's own `replayRun` reproduces the digest, and an exam ended at 30 s records 30 s and still scores. Same decisions, same score: scores are computed only by replaying the record through the desk's adapter, and a JSON round trip of the record gives identical parts and total; a changed action, another seed, another engine version, an unknown exam or another scenario version is refused with the reason. Scoring against risk and a baseline: pinned totals on the fixed seeds are reference 75 / 75.5, no action 31.2 / 29.9, tight and large 12.5 / 58.7, banded and skewed 94.6 / 82.9 (inventory / news); doing nothing earns no risk, drawdown or participation points, and a larger position earns fewer risk points. Debrief only after the end: no score text exists on the page while the exam runs; afterwards the score table, lesson, record facts and a link to the full debrief appear, and the score is saved locally. The browser test opens the inventory exam, starts the clock, places a quote, ends early with confirmation and gets a replayed score from its 2 recorded actions, then sees it in the exams table. |
| Security/accessibility notes | The countdown announcements go to a polite status region inside the 'Exam time' panel and only at the listed moments; the result heading receives focus; the score breakdown is a captioned table with reasons in words. |
| Changes to contracts or ADRs | Reference policies moved to `src/app/referencePolicies.ts` (tests import them through the old path). New `ExamRecord`, `replayExam`, `scoreDecision`, `scoreRecord`, `DECISION_EXAMS`, `REFERENCE_POLICY`. `DeskPanels` exported from RunScreen. Decision exam scores share the progress `quizzes` map. Exam ids `decision-inventory` and `decision-news`. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
