# TASK-5.7 — Assessment coverage and grader adversarial audit

| Field | Value |
|---|---|
| **ID** | `TASK-5.7` |
| **Phase** | 5 — Objective assessment and skill tracking |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-5.6](./TASK-5.6.md), [TASK-3.7](./TASK-3.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Ensure meaningful knowledge evaluation rather than untested answers.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **5.7.1** — Audit question counts and lesson skill coverage.
- [ ] **5.7.2** — Independently recompute all numeric question solutions.
- [ ] **5.7.3** — Test MCQ duplicate/ambiguous options and grading.
- [ ] **5.7.4** — Test numeric tolerance and invalid entries.
- [ ] **5.7.5** — Verify browser-only answer secrecy limitations disclosed.
- [ ] **5.7.6** — Add accessibility tests for review/hint flows.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] At least 60 validated and technically reviewed questions.
- [ ] No invalid answer key or unbounded input.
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
