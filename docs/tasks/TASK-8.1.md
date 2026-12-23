# TASK-8.1 — English-only editorial and content audit

| Field | Value |
|---|---|
| **ID** | `TASK-8.1` |
| **Phase** | 8 — Accessibility, privacy and English-only polish |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-2.7](./TASK-2.7.md), [TASK-3.2](./TASK-3.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Ensure every user-facing string, lesson, question, accessibility label and developer document ships in consistent English.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.1.1** — Create a centralized English copy/glossary reference with stable terminology.
- [x] **8.1.2** — Audit navigation, trading controls, error messages and lesson copy in English.
- [x] **8.1.3** — Check responsive English layout without truncating prices or risk labels.
- [x] **8.1.4** — Format USD prices in UI while retaining exact integer tick/cash accounting.
- [x] **8.1.5** — Add missing-copy and non-English-script CI checks.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] All player routes pass English-only copy and label checks.
- [x] User display formatting cannot affect deterministic engine outcomes.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** All player routes pass English-only copy and label checks.
- **Verification 2:** User display formatting cannot affect deterministic engine outcomes.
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
| Files changed | docs/COPY_REFERENCE.md (new), docs/ENGLISH_STYLE_GUIDE.md, docs/FILE_MAP.md; src/shared/terminology.ts, format.ts, format.test.ts (new); src/test/english-copy.test.tsx, e2e/english-layout.spec.ts (new); dollar formatting in src/features/account/account.ts, desk/quote.ts, market/DepthView.tsx, play/RunScreen.tsx, academy/labs/MarketSandboxLab.tsx and QuoteSpreadLab.tsx, src/content/scenarios.ts; US spellings in OrderTraceLab.tsx, ReplayScreen.tsx, MetricsPanel.tsx, diagnostics.ts, routes.ts, glossary, L12, Q039 and Q045 (typo-level fixes, no version bump per the question checklist); test expectations updated for dollar signs. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1391 tests), `npm run build`, `npm run test:e2e` (50 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first gate found tests expecting the old spellings and dollar-less amounts (a lab, guided play, scenario rules), and the route test's ban on dollar figures, which now applies to signed amounts only because starting cash in rules is real. My first terminology list also refused correct compound modifiers ("market-maker", "adverse-selection risk") and the lab id "order-book"; I narrowed it. |
| Scenario/fixture or E2E evidence | 8.1.1: docs/COPY_REFERENCE.md lists terms, money and price formats, control and message wording and claims; `src/shared/terminology.ts` holds the machine-checked spellings, forbidden claims and placeholders. 8.1.2: every route renders with real ids (a run, lesson L01, quiz level-1, a challenge code) and has a capitalized heading, real copy, no placeholder or forbidden claim, no foreign letters and an accessible name on every button, link, text box, checkbox, select, spin button, radio and slider; variant spellings found by the new check were fixed (cancelled, Cancelling, a P&L in route copy). 8.1.3: at 320 px the desk, debrief, daily page, My progress and lesson L13 have no horizontal page scroll and no element clipping its text, and the desk shows $10,000.00 and the quote check's reservation in full. 8.1.4: `usd`, `signedUsd` and `priceUsd` format cash as $1,234.56 and prices beside ticks (an In dollars column in Market depth, "9998 ticks ($99.98 each)" for fills) with integer string arithmetic; the digits equal the engine's `formatMinor` up to Number.MAX_SAFE_INTEGER, and non-integers throw instead of rounding; three float-based formatters in labs and scenario rules were replaced. 8.1.5: `src/test/english-copy.test.tsx` runs in `npm run test` (and so in the CI workflow) and rejects letters from non-Latin scripts (including look-alike Cyrillic) in shipped code, content and docs, variant spellings, undenied forbidden claims and placeholder text, with self-tests for each detector. Acceptance: display formatting is outside the engine, and engine golden digests are unchanged (all replay and signature tests pass). |
| Security/accessibility notes | Signed amounts keep explicit + and - so gain and loss never depend on color; the new depth column has a header; the copy test checks accessible names on all controls of every route. |
| Changes to contracts or ADRs | docs/COPY_REFERENCE.md (terms, formats, checks). |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] The entire release must use English UI, copy and documentation; no future translation build task.
- [ ] Run plan English-script check and editorial terminology review.

These items are mandatory acceptance obligations, not optional suggestions.
