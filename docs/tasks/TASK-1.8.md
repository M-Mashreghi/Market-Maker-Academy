# TASK-1.8 — Market simulation orchestrator

| Field | Value |
|---|---|
| **ID** | `TASK-1.8` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.4](./TASK-1.4.md), [TASK-1.6](./TASK-1.6.md), [TASK-1.7](./TASK-1.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Make one authoritative engine API for game, lessons and exams.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.8.1** — Implement initialize, step, applyPlayerAction, snapshot, finish.
- [x] **1.8.2** — Define phases setup, running, paused, finished and error.
- [x] **1.8.3** — Produce ordered events and current public book snapshots.
- [x] **1.8.4** — Separate exogenous tape from player-driven order effects.
- [x] **1.8.5** — Make engine independent of browser and React.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Scripted run yields expected state transitions.
- [x] Pausing and UI update rate do not alter outcomes.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Scripted run yields expected state transitions.
- **Verification 2:** Pausing and UI update rate do not alter outcomes.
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
| Implementation summary | `src/core/sim/run.ts` implements `EngineApi` end to end: `createRun` (setup, returns `ready`), `start` / `pause` / `resume`, `submitAction` (limit, market, cancel), `advance(n)` and `advanceUntil(t)` (step), `getPlayerView` (snapshot) and `finish`. Phases `ready -> running <-> paused -> finished`, plus terminal `error` when an invariant probe fails (last consistent state kept). An exogenous tape (fair value/news, agent wake-ups, session end) is built once from the seed; endogenous effects (book, ledger, events) change only through orders that pass validation, run-wide unique ids, the TASK-1.7 risk checks, matching and fill accounting on a trial ledger, so any rejection (overflow included) leaves book and ledger untouched. Events carry public/actor/private visibility; the player projection drops private events, renumbers sequences over visible events, renumbers fill ids and anonymizes counterparties. Session end marks at book mid / last trade / initial mid, then cancels all resting orders without liquidation trades. `finish` returns the action log, endedAtMs and three SHA-256 digests over canonical JSON (`src/core/sim/digest.ts`, pure TypeScript), and reconciles the ledger. Contract changes (RunStatus `error`, new API methods and result fields, codes `INVALID_SCENARIO` / `INVALID_STEP` / `INVALID_PHASE`) are recorded in an ADR-0008 addendum. |
| Files created/modified | src/core/sim/{run,digest,index}.ts; src/core/sim/run.test.ts; src/core/sim/digest.test.ts; src/core/types/engine-api.ts; src/core/types/errors.ts; docs/ENGINE_FORMAL_SPEC.md; docs/DECISIONS/ADR-0008.md; docs/ARCHITECTURE.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 18 files / 301 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | First full run: `npm run typecheck` and `npm run build` exited 2 and `npm run test:e2e` exited 1 (its build step): a type imported from the wrong module in run.test.ts, and digest.test.ts imported `node:crypto`, which the browser tsconfig has no types for. The Node cross-check was replaced with fixed SHA-256 vectors computed with Python hashlib; the rerun of every command above exited 0. |
| Edge cases covered | Scripted lifecycle with every wrong-phase command rejected and the same state object returned; `advance(0)`, `advance(10001)`, fractional counts and `advanceUntil` into the past rejected; `advance(n)` runs exactly n tape items; a player script with a resting bid (reservation equals 2 x price), cancel (reservation released), market buy (cash moves by the exact fill price, counterparty anonymized); seven player rejections (position limit, inventory, duplicate id, zero size, off-tick price, malformed id, unknown order) leave book and ledger identical; cancel of an agent order answers UNKNOWN_ORDER; rejected actions are logged; identical digests for identical seed and actions and different digests for another seed; five advance cadences (16 ms, 250 ms with pause/resume, 1 s, 7 s with pause/resume, one tape item at a time) give identical event and result digests; player actions leave the fair-value/news tape unchanged; ledger reconciliation, book invariants and inventory conservation hold over full runs with a strict probe; the player view and transition events contain no fair value, private news, agent ids or sequence gaps while the engine log does; early finish, finish before start, explicit fees and a forced invariant failure (error phase, finish throws). SHA-256 checked against FIPS vectors and padding-boundary vectors. |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, docs/DECISIONS/ADR-0008.md, docs/ARCHITECTURE.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | A replay function that re-runs a manifest's action log, and property-based invariant traces, are TASK-1.9; per-step ledger/reservation reconciliation inside the run is TASK-1.10 (today the default probe checks book invariants each step and `finish` reconciles the ledger). Post-finish reveal of private data and two-sided quote actions are not wired into the API yet. The app adapter (`src/app/adapter.ts`) does not use the engine yet; no playable UI exists. |
| Completed date | 2026-12-12 |


After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Implement central deterministic event queue with defined tie-breaks.
- [ ] Log all accepted and rejected commands with simulation version and virtual time.

These items are mandatory acceptance obligations, not optional suggestions.
