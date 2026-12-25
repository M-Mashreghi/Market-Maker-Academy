# TASK-9.4 — OSS policy, licensing and contribution system

| Field | Value |
|---|---|
| **ID** | `TASK-9.4` |
| **Phase** | 9 — Open-source launch and GitHub Pages release |
| **Status** | `[ ]` Pending *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-9.3](./TASK-9.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Invite useful contributions while protecting quality.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **9.4.1** — Add MIT license, contribution guide and code of conduct.
- [x] **9.4.2** — Create issues, PR templates and label conventions.
- [x] **9.4.3** — Document how to add new scenarios, lessons and translations.
- [x] **9.4.4** — Add SECURITY.md and responsible reporting instructions.
- [x] **9.4.5** — Define versioning and breaking-change policy.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [ ] Fresh contributor can add a scenario following docs.
- [ ] License and attribution files present.
- [ ] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [ ] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [ ] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Fresh contributor can add a scenario following docs.
- **Verification 2:** License and attribution files present.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | LICENSE (MIT, new), package.json and package-lock.json (`license: MIT`), CONTRIBUTING.md, CODE_OF_CONDUCT.md, .github/ISSUE_TEMPLATE/{bug_report,idea,config}.yml, .github/pull_request_template.md, docs/LABELS.md, docs/VERSIONING.md, docs/THIRD_PARTY_LICENSES.md (all new), docs/COMMUNITY_AND_OPEN_SOURCE.md, docs/FILE_MAP.md, scripts/tests/test_check_plan.py. Commit c5dcf33. |
| Commands and exit codes | Gate before commit: `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58), `npm run typecheck`, `npm run lint`, `npm run test` (1433 tests), `npm run build`, `npm run test:e2e` (106 tests), all exit 0. `npm install --package-lock-only --ignore-scripts --offline` exit 0 (npm accepts the lockfile license field). |
| Scenario/fixture or E2E evidence | 9.4.1: MIT license chosen by the owner on 2026-12-25; third-party audit: the built site ships only react, react-dom and scheduler (MIT); dev tools are permissive or MPL-2.0 used unmodified, none distributed. 9.4.2: bug and idea issue forms, blank issues off, a security contact link, a pull request template and 16 label conventions (labels are created on GitHub by the maintainer). 9.4.3: CONTRIBUTING covers scenarios (with the tested template), lessons, questions; translations are declined for v1 under the English-only rule and need an ADR. 9.4.4: SECURITY.md (TASK-8.6) linked from the README, CONTRIBUTING, the code of conduct and the issue forms. 9.4.5: docs/VERSIONING.md. Tests: license agrees in LICENSE, package.json, lockfile and README; runtime dependencies match the audit table; links resolve. |
| Security/accessibility notes | Security reports go to GitHub private vulnerability reporting, never to a public issue. Enabling private vulnerability reporting is a repository setting for the owner. |
| Changes to contracts or ADRs | docs/VERSIONING.md, docs/THIRD_PARTY_LICENSES.md, docs/LABELS.md. |
| Remaining blockers | Depends on TASK-9.3, which waits for TASK-9.2. The copyright line names Mohammad Mashreghi; the owner can change it. Creating the labels and enabling private vulnerability reporting are owner settings on GitHub. |
| Review / completion date | 2026-12-26 (written; waits for TASK-9.2) |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
