# TASK-9.6 — Contributor onboarding and playable open-source launch

| Field | Value |
|---|---|
| **ID** | `TASK-9.6` |
| **Phase** | 9 — Open-source release and deployment |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-9.5](./TASK-9.5.md), [TASK-8.8](./TASK-8.8.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Turn the release into an approachable GitHub project.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **9.6.1** — Document one-click browser demo and real setup commands.
- [ ] **9.6.2** — Capture an honest GIF from the actual implemented game.
- [ ] **9.6.3** — Add good-first-issues from safe scoped tasks.
- [ ] **9.6.4** — Publish scenario authoring examples and support policy.
- [ ] **9.6.5** — Verify project subpath and deep link behavior in deployed demo.
- [ ] **9.6.6** — Add a maintainer release and upgrade checklist.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] README promises match running features.
- [ ] Publishing remains user-authorized.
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
