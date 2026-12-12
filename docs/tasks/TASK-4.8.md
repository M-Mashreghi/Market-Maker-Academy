# TASK-4.8 — Scenario golden seeds and difficulty audit

| Field | Value |
|---|---|
| **ID** | `TASK-4.8` |
| **Phase** | 4 — Market scenario design |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-4.7](./TASK-4.7.md), [TASK-1.10](./TASK-1.10.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Make ten scenario packs reproducible, fair and engaging.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **4.8.1** — Pin scenario versions and at least two baseline seeds each.
- [ ] **4.8.2** — Run no-action and reference-policy smoke traces.
- [ ] **4.8.3** — Audit S01-S10 hidden-signal reveal boundaries.
- [ ] **4.8.4** — Verify fair comparison metadata for exogenous events.
- [ ] **4.8.5** — Measure unbounded event count and duration risks.
- [ ] **4.8.6** — Run human-readable scenario debrief tests.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] All ten scenarios have recorded reference signatures.
- [ ] Scenario JSON changes invalidate appropriate golden fixtures.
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
