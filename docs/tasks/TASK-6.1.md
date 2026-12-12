# TASK-6.1 — Event log serialization and replay controls

| Field | Value |
|---|---|
| **ID** | `TASK-6.1` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[ ]` Pending *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-1.9](./TASK-1.9.md), [TASK-2.7](./TASK-2.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Enable trustworthy playback of earlier decisions.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [ ] **6.1.1** — Store versioned seed, scenario config, actions and engine version.
- [ ] **6.1.2** — Implement deterministic re-simulation and optional snapshot checkpoints.
- [ ] **6.1.3** — Build timeline scrub, jump-to-fill and playback-speed controls.
- [ ] **6.1.4** — Verify stable serialization independent of runtime memory state.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [ ] Run replay matches original final equity and fills.
- [ ] Malformed event logs fail safely.
- [ ] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [ ] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [ ] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Run replay matches original final equity and fills.
- **Verification 2:** Malformed event logs fail safely.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Unverified at blueprint creation — fill this only after execution.**

| Field | Execution agent entry |
|---|---|
| Implementation summary | _Pending_ |
| Files created/modified | _Pending_ |
| Tests and exact commands | _Not run_ |
| Test outputs / exit codes | _Not run_ |
| Edge cases covered | _Pending_ |
| Documentation updated | _Pending_ |
| Remaining risks / blockers | _Pending_ |
| Completed date | _Pending_ |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Pin canonical serialization/version, player command sequence and digest algorithm.
- [ ] Replay restoration rejects mismatched major version or digest instead of silent best effort.

These items are mandatory acceptance obligations, not optional suggestions.
