# TASK-9.3 — Open-source README, demos and onboarding

| Field | Value |
|---|---|
| **ID** | `TASK-9.3` |
| **Phase** | 9 — Open-source launch and GitHub Pages release |
| **Status** | `[ ]` Pending *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-9.2](./TASK-9.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Make the GitHub repository instantly understandable.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **9.3.1** — Write concise English README with demo link and screenshot placeholders.
- [x] **9.3.2** — Prepare capture checklist for GIF showing quote to fill to score.
- [x] **9.3.3** — Document dev setup, architecture and example challenges.
- [x] **9.3.4** — Add FAQ on fairness, real-money disclaimer and reproducibility.
- [x] **9.3.5** — Provide screenshots only from actual implemented UI.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [ ] New contributor can run app from README only.
- [ ] All links resolve and demos match shipped features.
- [ ] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [ ] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [ ] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** New contributor can run app from README only.
- **Verification 2:** All links resolve and demos match shipped features.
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
| Files changed | README.md (rewritten), GETTING_STARTED.md, docs/setup/LOCAL_DEVELOPMENT.md, docs/DEMO_CAPTURE.md (new), docs/media/{home,desk,debrief,lesson}.png (new), e2e/capture.spec.ts (new), src/test/open-source.test.ts (new). Commit c5dcf33. |
| Commands and exit codes | Gate before commit: `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58), `npm run typecheck`, `npm run lint`, `npm run test` (1433 tests), `npm run build`, `npm run test:e2e` (106 tests), all exit 0. `MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium`: 1 passed, exit 0 (writes the four screenshots). |
| Scenario/fixture or E2E evidence | 9.3.1: README with the demo address, real screenshots, features limited to what is built and tested. 9.3.2: GIF capture checklist (quote, fill, debrief) in docs/DEMO_CAPTURE.md; the GIF itself is TASK-9.6.2. 9.3.3: setup, checks, controls, architecture and two example challenge links. 9.3.4: FAQ on investment advice and real money, fairness, comparable scores and reproducibility. 9.3.5: screenshots come from the seeded build via `e2e/capture.spec.ts`. `src/test/open-source.test.ts` checks every relative link in 14 public documents resolves, the README images exist with alt text, and the README makes no profit, realism or ranking promise. |
| Security/accessibility notes | Every README image has descriptive alt text (tested). |
| Changes to contracts or ADRs | None. |
| Remaining blockers | Depends on TASK-9.2, which is not verified. Acceptance "All links resolve and demos match shipped features" holds for repository links; the demo link answers only after Pages is enabled. |
| Review / completion date | 2026-12-26 (written; waits for TASK-9.2) |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
