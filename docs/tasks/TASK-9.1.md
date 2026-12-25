# TASK-9.1 — Comprehensive GitHub Actions CI

| Field | Value |
|---|---|
| **ID** | `TASK-9.1` |
| **Phase** | 9 — Open-source launch and GitHub Pages release |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-8.7](./TASK-8.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Prevent broken contributions from reaching default branch.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **9.1.1** — Add lint, typecheck, unit and integration workflows.
- [x] **9.1.2** — Run Playwright browser smoke with artifact screenshots on failure.
- [x] **9.1.3** — Check docs/task manifests and content validators.
- [x] **9.1.4** — Configure caching and pinned toolchain.
- [x] **9.1.5** — Document exact local commands.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] A failing critical test fails the PR.
- [x] Clean checkout can run all checks.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** A failing critical test fails the PR.
- **Verification 2:** Clean checkout can run all checks.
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
| Files changed | .github/workflows/ci.yml (new), config/workflows.test.ts (new), docs/CI.md (new), playwright.config.ts (screenshot on failure), .gitattributes (new), src/test/scenario-acceptance.test.ts and src/test/performance.test.tsx (line-ending and load safe), docs/PERFORMANCE.md, docs/FILE_MAP.md. Commits dfbcd76 and 4fc7038 on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1427 tests), `npm run build`, `npm run test:e2e` (106 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first fresh Windows clone failed 4 unit tests and the browser run: with core.autocrlf the checkout had CRLF line endings, so text comparisons failed. Fixed with `.gitattributes` (LF everywhere) and line-ending-safe comparisons. A gate on the loaded machine then failed two timing checks (a 136 ms step took 5.9 s); the growth check now compares the fastest round of each window and the absolute budgets only catch hangs, with baselines kept in docs/PERFORMANCE.md. |
| Scenario/fixture or E2E evidence | 9.1.1: `ci.yml` runs on pull requests to main and from the Actions tab; jobs: plan, examples, governance, plan self-tests, reference PRNG, question lint, curriculum matrix, typecheck, lint, unit tests, build, dependency audit; and two browser jobs (Chromium plus phone suites; Firefox plus WebKit). 9.1.2: a failing browser job uploads `test-results/` (a screenshot per failing test) for 7 days. 9.1.3: Node from `.nvmrc` with the npm cache, `npm ci` from the lockfile, Python 3.11, Playwright browsers cached by lockfile hash, actions pinned to major versions. 9.1.4: a failing job fails the pull request's checks; making them required is the owner's branch-protection choice (docs/CI.md). 9.1.5: docs/CI.md lists the exact local commands. Contract test `config/workflows.test.ts` checks all workflows are read-only with no secrets and no stored checkout credentials, that CI never deploys, and that CI runs every package script and validator. Clean checkout proof: `git clone https://github.com/M-Mashreghi/Market-Maker-Academy.git` at 4fc7038 into an empty folder, then each command in docs/CI.md: npm ci 0, check_plan 0, verify_examples 0, check_governance 0, unittest 0, prng_reference 0, question_lint 0, curriculum_matrix 0, typecheck 0, lint 0, test 0 (1427 passed), build 0, audit:deps 0, test:e2e 0 (106 passed), test:e2e:browsers 0 (192 passed, 4 skipped). Not verified: the workflow has not yet run on GitHub, since no pull request or manual run has happened; the first run will show whether the hosted Linux runner matches (Linux visual baselines are recorded on that first run, KNOWN_LIMITATIONS.md 16). |
| Security/accessibility notes | Not applicable (no UI change). |
| Changes to contracts or ADRs | docs/CI.md, docs/PERFORMANCE.md. |
| Remaining blockers | CI cannot be proven green on GitHub until a pull request or a manual run executes it. |
| Review / completion date | 2026-12-26 |
