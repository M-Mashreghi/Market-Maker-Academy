# TASK-0.1 — Project governance & task protocol

| Field | Value |
|---|---|
| **ID** | `TASK-0.1` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | None (initial task) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Define scope and agent execution rules before implementation.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `the current repository and governance files are available`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.1.1** — Create root CLAUDE.md and compatibility .cursorrules.
- [x] **0.1.2** — Establish one-task-at-a-time workflow and status legend.
- [x] **0.1.3** — Define acceptance evidence, blocker handling and change control.
- [x] **0.1.4** — Create docs/DECISIONS for architecture decisions.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Check all required governance files exist.
- [x] Verify task ledger begins with every task pending.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Check all required governance files exist.
- **Verification 2:** Verify task ledger begins with every task pending.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Verified on 2026-12-12 by execution agent.**

| Field | Execution agent entry |
|---|---|
| Implementation summary | Governance files already present from the blueprint (CLAUDE.md, .cursorrules, RULES.md workflow and status legend, CLAUDE_WORKFLOW.md blocker handling, docs/DECISIONS with ADR-0001..0006) were audited. Added `scripts/check_governance.py` which verifies them and has a `--self-test` that proves a missing `.cursorrules` is rejected. `check_plan.py` now counts completed `[x]` checklist items so finished task files still validate. |
| Files created/modified | scripts/check_governance.py (new); scripts/check_plan.py; docs/tasks/TASK-0.1.md; docs/TASKS.md; docs/HANDOFF.md |
| Tests and exact commands | `python3 scripts/check_governance.py` (exit 0); `python3 scripts/check_governance.py --self-test` (exit 0); `git show main:docs/TASKS.md | grep -cE '^- \[ \] \*\*TASK-'` -> 95 and `grep -cE '^- \[(x|-)\] \*\*TASK-'` -> 0 (exit 1, no matches) proving the ledger began all-pending; `python3 scripts/check_plan.py` (exit 0) |
| Test outputs / exit codes | All listed commands exited 0 except the intentional negative checks noted above. |
| Edge cases covered | Missing governance file (self-test), ADR without Status/Decision, missing status legend tokens. |
| Documentation updated | docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | None. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
