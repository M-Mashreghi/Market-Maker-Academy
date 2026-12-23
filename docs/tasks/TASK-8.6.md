# TASK-8.6 — Security, privacy and dependency review

| Field | Value |
|---|---|
| **ID** | `TASK-8.6` |
| **Phase** | 8 — Accessibility, localization, offline and security |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-8.4](./TASK-8.4.md), [TASK-7.4](./TASK-7.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Protect players despite serverless architecture.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.6.1** — Audit imports, share codes, HTML sanitization and link handling.
- [x] **8.6.2** — Document no third-party tracking and no account requirement.
- [x] **8.6.3** — Pin lockfile and automate vulnerability reporting.
- [x] **8.6.4** — Add content security policy feasible for static deploy.
- [x] **8.6.5** — Provide data deletion instructions.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] No eval or arbitrary code from JSON.
- [x] No user data leaves device in default flow.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** No eval or arbitrary code from JSON.
- **Verification 2:** No user data leaves device in default flow.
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
| Files changed | config/csp.ts (new), vite.config.ts; src/storage/eraseAll.ts and test (new), src/storage/backend.ts (closes on versionchange); src/features/settings/DataPanel.tsx and test (new), SettingsScreen.tsx; src/test/no-upload.test.ts (audit checks), src/test/lockfile.test.ts (new); e2e/security.spec.ts (new), e2e/guided-play.spec.ts, e2e/replay-golden.spec.ts, e2e/round-controls.spec.ts; .npmrc, package.json (`audit:deps`), .github/workflows/audit.yml (manual only); SECURITY.md (new); docs/SECURITY_AND_PRIVACY.md, docs/FILE_MAP.md, README.md; scripts/tests/test_check_plan.py (copies SECURITY.md). One commit on `main`, then this log. A separate earlier commit (6374abc) fixed engine step cost found while gating this task. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1424 tests), `npm run build`, `npm run test:e2e` (93 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Two browser tests injected an inline style and an inline script, which the new policy correctly blocked; they now use the style object API and the test driver. The plan copy test lacked the new root SECURITY.md. One gate run hit a test worker crash and two runs hit real-time clock waits on a heavily loaded machine; the crashed file passed alone and the clock wait now allows 15 s. |
| Scenario/fixture or E2E evidence | 8.6.1: audit table in docs/SECURITY_AND_PRIVACY.md covering code from data, HTML injection, imports, challenge links, outside links, network, storage and hidden information, each tied to a test; new static checks forbid eval, the Function constructor, string timers, computed dynamic import, raw HTML writes, cookies and localStorage, and outside links other than the project's own with noopener. 8.6.2: Settings shows 'Your data in this browser' (no account, sign-in, tracking or analytics; what is stored); a browser test confirms a full visit requests nothing off-site. 8.6.3: lockfile test checks package-lock v3 matches package.json and pins every package to the npm registry with a SHA-512 hash; `.npmrc` save-exact; `npm run audit:deps` reported 0 vulnerabilities (exit 0); a manual-only audit workflow. 8.6.4: the build adds a strict CSP meta tag (self-only scripts, styles, connections; no objects, base or forms); a browser test visits lessons, plays and ends a session, opens the debrief, Settings and My progress with no violation. 8.6.5: 'Delete all data in this browser' removes the IndexedDB database, `mma-` caches and the service worker after confirmation, reloads, and reports refusal honestly (unit tests with fakes; browser test shows a saved record gone after reload); deletion instructions in docs and in the app. Acceptance: no eval or code from JSON (static test); no user data leaves the device (static and browser tests). |
| Security/accessibility notes | The delete control uses a named button, an alert dialog with the consequence stated, a status message while deleting and an error message on refusal. |
| Changes to contracts or ADRs | docs/SECURITY_AND_PRIVACY.md, SECURITY.md. |
| Remaining blockers | None for this task. Owner choices noted in docs: enabling Dependabot and private vulnerability reporting are repository settings. |
| Review / completion date | 2026-12-23 |
