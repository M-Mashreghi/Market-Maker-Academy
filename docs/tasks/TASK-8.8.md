# TASK-8.8 — English-only product and static privacy gate

| Field | Value |
|---|---|
| **ID** | `TASK-8.8` |
| **Phase** | 8 — Accessibility, privacy and English-only polish |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-8.7](./TASK-8.7.md), [TASK-3.7](./TASK-3.7.md), [TASK-5.7](./TASK-5.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Enforce single-language shipping and no tracking policy.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **8.8.1** — Scan source content and documentation for non-English scripts.
- [ ] **8.8.2** — Review user-facing terms, glossary and error copy.
- [ ] **8.8.3** — Inspect outgoing network requests in normal gameplay.
- [ ] **8.8.4** — Verify English-first responsive copy and accessible labels.
- [ ] **8.8.5** — Check portable content pack imported text is safely rendered.
- [ ] **8.8.6** — Audit export/delete privacy affordances.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] No bundled non-English copy or filenames in release.
- [ ] Guest play makes no surprise third-party requests.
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
