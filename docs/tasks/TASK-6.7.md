# TASK-6.7 — Replay hardening and malformed-import testing

| Field | Value |
|---|---|
| **ID** | `TASK-6.7` |
| **Phase** | 6 — Replay, analytics and debugging |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-6.6](./TASK-6.6.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Defend against corrupt or malicious user-provided replay files.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **6.7.1** — Add schema major/minor upgrade policy.
- [ ] **6.7.2** — Validate file bytes, nesting, event count, ID lengths.
- [ ] **6.7.3** — Reject unsafe numeric precision and impossible timestamps.
- [ ] **6.7.4** — Fuzz imports with malformed ordered action logs.
- [ ] **6.7.5** — Recompute imported totals instead of trusting score claims.
- [ ] **6.7.6** — Implement digest mismatch error flows and version migration tests.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] Replay import never executes code.
- [ ] Corrupt replay cannot alter unrelated saved progress.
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
