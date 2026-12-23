# TASK-5.5 — Mastery scoring and practice recommendations

| Field | Value |
|---|---|
| **ID** | `TASK-5.5` |
| **Phase** | 5 — Objective assessments and mastery |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-5.3](./TASK-5.3.md), [TASK-3.6](./TASK-3.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Use assessments to identify next learning need.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **5.5.1** — Map questions and challenges to skill taxonomy.
- [x] **5.5.2** — Compute interpretable skill-level scores and minimum evidence.
- [x] **5.5.3** — Recommend review lessons from weak areas.
- [x] **5.5.4** — Distinguish incomplete/unattempted from low performance.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Mastery scores reproducible from stored attempts.
- [x] No incorrect auto-master from a single easy item.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Mastery scores reproducible from stored attempts.
- **Verification 2:** No incorrect auto-master from a single easy item.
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
| Files changed | src/content/mastery.ts (new) and mastery.test.ts; src/features/exams/decisionExams.ts (exam skill tags); src/features/progress/ProgressScreen.tsx (Mastery column, rule text, Review next section, sideways-scrolling table) and its tests; docs/ASSESSMENT_PROTOCOL.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1092 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (52 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: my first expectation for the suggestion order assumed order types was weaker; the arithmetic gives order book 33% and order types 50%, so the test now expects order book first with the computation written beside it. The added Mastery column made the skills table 44 px wider than a 360 px screen (caught by the existing navigation overflow test); the table now scrolls sideways inside a focusable, labelled container using the existing `table-scroll` style. |
| Scenario/fixture or E2E evidence | Taxonomy: every shipped question maps to the skill tags of its lesson (a test checks all 29 appear as evidence), weighted by difficulty 1/2/3; the two timed exams map to inventory, risk and quotes, and news, risk and quotes, weight 3. Scores: the weighted mean over attempted items, a question worth 1 when last right, 0.5 when right before but not last, 0 when never right, an exam worth its last score; worked examples are checked exactly (2 of 6 = 33%, news 70% from one question and an exam last scored 40 after 90). Minimum evidence: one easy item right gives 'Not enough evidence yet' (score 100 but no level), two easy items (weight 2) still do, and a third item reaching weight 4 gives a level; boundaries 80/79/50/49 checked. Reproducible: a record saved as JSON, validated and reopened in a new store gives identical mastery for every skill. Not attempted versus low: 'Not attempted yet (0 of 8 items)' versus 'Needs review: 0% from 3 of 8 items'. Recommendations: none with no evidence or a single wrong answer; with enough evidence the weakest skill comes first, only lessons whose questions were last answered wrongly, each once, at most three, with a reason naming the skill, its score and the question. The progress screen shows the mastery column with the rule explained, a Review next list linking to L11 and L12 in the test case, and a plain message when there is nothing to review. |
| Security/accessibility notes | Mastery levels are words with the numbers behind them, never colour alone; the rule is explained in text next to the table; the table's scroll container is focusable and labelled for keyboard users; Review next is a labelled section of links. |
| Changes to contracts or ADRs | New module `src/content/mastery.ts` (`skillMastery`, `reviewSuggestions`, `statusFor`, `masteryText`, constants). `DecisionExam` gains `skillTags`. No change to the saved record. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
