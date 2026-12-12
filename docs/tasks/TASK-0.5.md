# TASK-0.5 — Information architecture and visual system

| Field | Value |
|---|---|
| **ID** | `TASK-0.5` |
| **Phase** | 0 — Governance, UX strategy and repository foundation |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.2](./TASK-0.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `docs/, scripts/ and repository configuration` |

## 1. User value and intent

Make the app usable by newcomers and attractive for GitHub demo.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **0.5.1** — Specify home, academy, play, challenge, replay, exam, stats and settings routes.
- [x] **0.5.2** — Create tokens for light/dark, spacing, typography and color semantics.
- [x] **0.5.3** — Define reusable panels, buttons, number input and feedback states.
- [x] **0.5.4** — Draw desktop and mobile wireframes with accessibility notes.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Document routes and screen-level success criteria.
- [x] No route requires an account.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Document routes and screen-level success criteria.
- **Verification 2:** No route requires an account.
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
| Implementation summary | Typed route catalog (13 hash routes plus not-found) with per-screen success criteria, empty states, scope and a literal `requiresAccount: false`; pure `matchRoute`/`hrefFor` with bounded parameter validation. Design tokens for light/dark (system default plus `data-theme` override), spacing, typography, hit target, focus and motion, with semantic buy/sell, gain/loss and feedback colors. Base components `Panel`, `Button`, `NumberInput` (locale-independent integer parsing, accessible error) and `Feedback` (text-labelled tones, alert vs status). Desktop and mobile wireframes with accessibility notes. The home shell now uses `Panel` and `Feedback`. Routing is not wired into the shell (TASK-2.1/0.6). |
| Files created/modified | docs/INFORMATION_ARCHITECTURE.md (new); docs/PRODUCT.md (link); src/app/routes.ts, src/app/routes.test.ts; src/styles/tokens.css, src/styles/global.css; src/shared/ui/{Panel,Button,NumberInput,Feedback}.tsx, parseIntegerInput.ts, index.ts, components.test.tsx, parseIntegerInput.test.ts; src/test/tokens-contrast.test.ts; src/app/App.tsx; e2e/design-system.spec.ts |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 7 files / 85 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 Playwright tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0) |
| Test outputs / exit codes | All listed commands exited 0. A first `python scripts/check_plan.py` run exited 1 because a test literal contained Arabic-Indic digits; replaced with `\u` escapes and re-run (exit 0). |
| Edge cases covered | Unknown, traversal (`..`, `%2e%2e`), markup and over-long route parameters return not-found; hrefFor rejects unknown ids and unsafe params; integer parser rejects decimals, grouping separators, exponents, `+`, hex, fullwidth and Arabic-Indic digits, empty, out-of-range and unsafe integers; WCAG AA contrast computed for all text pairs in both themes and 3:1 for borders/focus; light/dark/forced theme and reduced-motion verified in Chromium. |
| Documentation updated | docs/INFORMATION_ARCHITECTURE.md, docs/PRODUCT.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Screen-reader and manual keyboard review of real screens happens when screens exist (TASK-2.1 onward). Theme override has no Settings control or persistence yet. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.
