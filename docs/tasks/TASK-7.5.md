# TASK-7.5 — Sharing UX and honest community design

| Field | Value |
|---|---|
| **ID** | `TASK-7.5` |
| **Phase** | 7 — Daily challenges and community-friendly sharing |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-7.2](./TASK-7.2.md), [TASK-7.3](./TASK-7.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Encourage organic GitHub discovery without fake leaderboards.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **7.5.1** — Create share result text/image from local analytics.
- [x] **7.5.2** — Offer share challenge and source link with clear attribution.
- [x] **7.5.3** — Explain that scores are self-reported and not globally verified.
- [x] **7.5.4** — Add unobtrusive feedback and contribution links.
- [x] **7.5.5** — Respect browser share/copy fallbacks.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] No fabricated global rank visible anywhere.
- [x] Works without any remote service.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** No fabricated global rank visible anywhere.
- **Verification 2:** Works without any remote service.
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
| Files changed | src/features/share/share.ts, SharePanel.tsx, share.test.tsx (new; sharing moved out of ResultPanels.tsx); src/app/project.ts (new), AppShell.tsx and App.test.tsx (footer links); src/features/runs/SavedRunsPanel.tsx (`downloadText` takes a type); src/features/result/ResultScreen.tsx, ResultPanels.tsx and its test; src/styles/global.css; docs/SECURITY_AND_PRIVACY.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1366 tests), `npm run build`, `npm run test:e2e` (42 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. None. |
| Scenario/fixture or E2E evidence | 7.5.1: the summary text and a standalone SVG image (title, description, equity line) come from the run's own result and equity curve; neither contains the seed by default; markup in titles is escaped; ticking options adds the seed and details. 7.5.2: the text includes a challenge link (checked code) when chosen and a source link with the project name by default, which can be unticked. 7.5.3: every text and image ends with "Local, unverified personal result; not a ranking.", the panel says nobody can verify results and there is no leaderboard or global ranking, and a pattern check finds no ranking or verified-score wording. 7.5.4: the footer lists Source code and Report a problem links with `rel="noopener noreferrer"` and says the app sends nothing there. 7.5.5: the share-sheet button appears only where the browser has one, a refused share says to copy instead (a cancelled one says nothing), copying falls back to selecting the text, and the image saves as a file. Acceptance: no remote service is used (the no-network source scan still passes), and no global rank is shown. |
| Security/accessibility notes | Share options are labelled checkboxes in a fieldset; the summary is a labelled text area with a named Copy button; results of share and copy are announced; the SVG has a title and description; footer links are in a labelled list. |
| Changes to contracts or ADRs | Sharing behaviour documented in docs/SECURITY_AND_PRIVACY.md "Sharing". |
| Remaining blockers | None. The footer links point at the GitHub repository named in `src/app/project.ts`; whether that repository is public is the owner's choice (Phase 9). |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Clearly label all rankings as local, self-reported and unverifiable in a browser-only app.
- [ ] Design sharing for seed reproducibility rather than score-proof theater.

These items are mandatory acceptance obligations, not optional suggestions.
