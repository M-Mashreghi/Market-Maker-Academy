# TASK-9.5 — v1 release audit and publish checklist

| Field | Value |
|---|---|
| **ID** | `TASK-9.5` |
| **Phase** | 9 — Open-source launch and GitHub Pages release |
| **Status** | `[ ]` Pending *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-9.4](./TASK-9.4.md), [TASK-5.6](./TASK-5.6.md), [TASK-6.6](./TASK-6.6.md), [TASK-7.5](./TASK-7.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Only announce features that exist and are tested.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **9.5.1** — Run full release gate against acceptance matrix.
- [x] **9.5.2** — Produce seed-based golden-demo replay and screenshots.
- [x] **9.5.3** — Write release notes and known limitations.
- [x] **9.5.4** — Verify English demo, accessible basic path and offline re-entry.
- [x] **9.5.5** — Tag version only when all blocking checks pass.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Published build matches tagged commit.
- [x] No checklist item claimed completed without evidence.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Published build matches tagged commit.
- **Verification 2:** No checklist item claimed completed without evidence.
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
| Files changed | docs/RELEASE_AUDIT_v1.md, docs/RELEASE_NOTES_v1.0.0.md (new), docs/CHANGELOG.md, docs/FILE_MAP.md, examples/demo/ (golden demo run and summary, new), docs/media/replay.png (new), src/test/golden-demo.test.ts (new), e2e/deployed.spec.ts (live English, keyboard and offline checks), e2e/capture.spec.ts (replay screenshot), vite.config.ts (local test workers). Commit 1089256. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1435 tests), `npm run build`, `npm run test:e2e` (107 tests), Python plan, examples, governance and self-tests (58): all exit 0. `npm run test:e2e:browsers`: 194 passed, 16 skipped, exit 0. Live: `MMA_SITE_URL=https://m-mashreghi.github.io/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts --project=chromium --project=firefox --project=webkit`: 13 passed, 2 skipped (WebKit keyboard and offline), exit 0. `MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium`: 1 passed. Two gate attempts failed before any test ran because Vitest workers timed out at start-up on the loaded machine; local workers are now capped at half the cores. |
| Scenario/fixture or E2E evidence | 9.5.1: every gate M0 to M5 and every acceptance-matrix row mapped to evidence in docs/RELEASE_AUDIT_v1.md; no stop-the-line defect. 9.5.2: golden demo `examples/demo/mma-run-classic-demo00v1.json` (Classic, seed demo00v1, 33 actions, 14 fills, -$0.78), pinned and replayed by `src/test/golden-demo.test.ts` (a tampered seed is refused), imported in the real app and screenshotted (docs/media/replay.png). 9.5.3: release notes and change log; KNOWN_LIMITATIONS.md current. 9.5.4: English only, keyboard path and offline re-entry checked on the live site. |
| Security/accessibility notes | Keyboard path and English check run against the live site. |
| Changes to contracts or ADRs | None. |
| Remaining blockers | None. 9.5.5: the owner approved the release on 2026-12-26. Commit d19bd17 set version 1.0.0 (package.json, lockfile, home page "Version 1.0.0", a test keeps them equal) after a full gate (1437 unit, 107 browser tests, exit 0); its Pages run 51968128310 was green (build, deploy, live smoke test); the live page serves `assets/index-BuAzuehC.js`, the same file a clean local build of d19bd17 produces. Annotated tag `v1.0.0` on d19bd17 pushed (`git ls-remote --tags origin v1.0.0` shows it). No GitHub release page, as the owner chose. The gate also found that a settings change made while storage was still opening was dropped; fixed in d19bd17 with a test. |
| Review / completion date | 2026-12-26 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [x] Require actual M0-M5 milestone evidence, with all required v1 tasks checked.
- [x] No fabricated demo, coverage report, screenshot or user count.

These items are mandatory acceptance obligations, not optional suggestions.
