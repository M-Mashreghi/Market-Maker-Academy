# TASK-12.1 — In-browser scenario authoring wizard

| Field | Value |
|---|---|
| **ID** | `TASK-12.1` |
| **Phase** | 12 — Community creators and scenario packs (optional) |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `post-v1-rfc` |
| **Dependencies** | [TASK-9.6](./TASK-9.6.md), [TASK-7.4](./TASK-7.4.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Help non-programmers build safe market scenarios.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **12.1.1** — Design guided scenario form with bounds.
- [ ] **12.1.2** — Validate draft against published JSON schema.
- [ ] **12.1.3** — Offer preview with chosen seed and reference bot.
- [ ] **12.1.4** — Save drafts locally with version metadata.
- [ ] **12.1.5** — Generate readable errors for invalid fields.
- [ ] **12.1.6** — Export safe scenario JSON, not JavaScript.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] A beginner authors a valid scenario without source editing.
- [ ] Invalid data cannot execute code.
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
