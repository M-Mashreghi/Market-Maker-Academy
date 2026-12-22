# TASK-3.7 — Curriculum content and math audit

| Field | Value |
|---|---|
| **ID** | `TASK-3.7` |
| **Phase** | 3 — Interactive market-making academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-3.5](./TASK-3.5.md), [TASK-3.6](./TASK-3.6.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Verify each of the 24 lessons and numeric worked examples.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **3.7.1** — Create exact lesson coverage matrix L01-L24.
- [x] **3.7.2** — Check each worked example with independent tests.
- [x] **3.7.3** — Audit prerequisites and links to S01-S10.
- [x] **3.7.4** — Ensure English glossary terms are consistent.
- [x] **3.7.5** — Test exercise renderer for boundary values.
- [x] **3.7.6** — Document editorial review status for every lesson.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] All 24 lessons pass schema and objective tests.
- [x] No incorrect worked example or broken prerequisite.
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
| Files changed | docs/CURRICULUM_AUDIT.md (generated matrix, checking method, scenario links, glossary, review status); scripts/curriculum_matrix.py; scripts/tests/test_curriculum_math.py; src/content/curriculum.test.ts (glossary consistency); src/features/academy/labs/labsUi.test.tsx (boundary values); 13 lesson files (glossary links on first use; two unused terms dropped from L02 and L24). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (782 tests), `npm run build`, `npm run test:e2e` (30 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (45 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | All 24 lessons, 25 questions, the course and the glossary pass both validators (`verify_examples.py`: 51 content files) and `curriculum.test.ts`. Worked examples are checked twice by independent code: 9 Python tests with their own FIFO book and exact fractions, and the TypeScript tests that re-run engine-based examples on fixed seeds. `python scripts/curriculum_matrix.py --check` and a Python test keep the audit matrix equal to the content. Boundary tests cover every lab at its limits (order sizes 1 and 20 against 0, 21, empty and 2.5; limits 9,990 and 10,010 against 10,011; payoffs of plus and minus 10,000 and weights 0 and 100 against 101; spread 1 to 1,000,000; sandbox size 26 and a bid at the ask). One of my own boundary expectations was wrong (990,000 / 105 is 9,428.57) and was corrected after the app showed the right value. |
| Security/accessibility notes | No UI change apart from glossary links, which are keyboard buttons with an expandable definition. |
| Changes to contracts or ADRs | None. Lesson content versions bumped where text changed. |
| Remaining blockers | The scenario links audit found that 15 lessons use a stand-in scenario (S01, S04 or S09) because S02, S03, S05, S06, S07 and S10 are built in Phase 4; the matrix marks them and they should be relinked then. All content is at `technical_review`: no independent human expert or editor has reviewed it. |
| Review / completion date | 2026-12-22 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
