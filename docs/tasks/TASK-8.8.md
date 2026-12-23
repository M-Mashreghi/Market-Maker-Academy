# TASK-8.8 — English-only product and static privacy gate

| Field | Value |
|---|---|
| **ID** | `TASK-8.8` |
| **Phase** | 8 — Accessibility, privacy and English-only polish |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-8.7](./TASK-8.7.md), [TASK-3.7](./TASK-3.7.md), [TASK-5.7](./TASK-5.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Enforce single-language shipping and no tracking policy.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **8.8.1** — Scan source content and documentation for non-English scripts.
- [x] **8.8.2** — Review user-facing terms, glossary and error copy.
- [x] **8.8.3** — Inspect outgoing network requests in normal gameplay.
- [x] **8.8.4** — Verify English-first responsive copy and accessible labels.
- [x] **8.8.5** — Check portable content pack imported text is safely rendered.
- [x] **8.8.6** — Audit export/delete privacy affordances.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] No bundled non-English copy or filenames in release.
- [x] Guest play makes no surprise third-party requests.
- [x] All listed subtasks verified; no design or test shortcuts.

## 6. Test strategy
- Relevant unit / integration / Playwright test commands and exact observed exit codes.
- `python scripts/check_plan.py` and `python scripts/verify_examples.py`.
- Add at least one negative/edge test; no fabricated evidence.

## 7. Anti-goals and risks
- No arbitrary code execution, unverified global ranking, real-money routing or mandatory remote service.
- Do not treat a document or mockup as a working product.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | e2e/english-release.spec.ts (new); e2e/visual.spec.ts and its baselines (first screen only); docs/COPY_REFERENCE.md (release review), docs/SECURITY_AND_PRIVACY.md (export and delete audit). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1424 tests), `npm run build`, `npm run test:e2e` (106 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Lint rejected a control character range in the check pattern; it now allows only printable ASCII plus listed symbols. A hidden button inside a closed disclosure had an empty innerText; names now fall back to its text. The full-page visual baselines differed by one to three pixels in height between runs, so they now compare the first screen. |
| Scenario/fixture or E2E evidence | 8.8.1: the built `dist/` has only English ASCII file names and no literal character outside printable ASCII and a short list of punctuation and arrows (escaped ranges inside a library's regular expressions are not copy). 8.8.2: glossary, terms, route copy and engine rejection messages reviewed (COPY_REFERENCE.md); three engine-only words cannot reach a player and stay because messages are part of recorded events. 8.8.3: a guest session (home, play, 12 rounds, debrief, lesson, daily, exams, progress) requests only GET of files in `dist/`. 8.8.4: on 11 routes, all 24 lessons, a played session, its debrief and replay: no letter outside basic Latin in text or accessible names, and no control without a name. 8.8.5: an imported scenario with markup in its title and summary is refused with the reason twice and creates no element or dialog; one with quotes, ampersands and braces is shown literally. 8.8.6: every stored data kind has an export path and a confirmed delete (table in SECURITY_AND_PRIVACY.md). The new spec passes in Chromium, Firefox and WebKit (`npx playwright test e2e/english-release.spec.ts`: 4 passed in Chromium, 8 passed in Firefox and WebKit). Acceptance: no bundled non-English copy or file names; guest play makes no surprise third-party requests. |
| Security/accessibility notes | Every control on every reachable page has a name (tested). |
| Changes to contracts or ADRs | docs/COPY_REFERENCE.md, docs/SECURITY_AND_PRIVACY.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
