# TASK-3.7 — Curriculum content and math audit

| Field | Value |
|---|---|
| **ID** | `TASK-3.7` |
| **Phase** | 3 — Interactive market-making academy |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-3.5](./TASK-3.5.md), [TASK-3.6](./TASK-3.6.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Verify each of the 24 lessons and numeric worked examples.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **3.7.1** — Create exact lesson coverage matrix L01-L24.
- [ ] **3.7.2** — Check each worked example with independent tests.
- [ ] **3.7.3** — Audit prerequisites and links to S01-S10.
- [ ] **3.7.4** — Ensure English glossary terms are consistent.
- [ ] **3.7.5** — Test exercise renderer for boundary values.
- [ ] **3.7.6** — Document editorial review status for every lesson.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] All 24 lessons pass schema and objective tests.
- [ ] No incorrect worked example or broken prerequisite.
- [ ] All listed subtasks verified; no design or test shortcuts.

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
| Files changed | Not started |
| Commands and exit codes | Not run |
| Scenario/fixture or E2E evidence | Not run |
| Security/accessibility notes | Not reviewed |
| Changes to contracts or ADRs | None |
| Remaining blockers | None recorded |
| Review / completion date | Pending |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
