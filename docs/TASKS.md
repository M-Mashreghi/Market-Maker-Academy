# Task ledger — one authoritative status entry per atomic task

**Not a completed application.** Phase 0 foundation work has started; the market engine and game are not implemented yet. A task is pending until implemented and verified.

States: `[ ]` pending · `[-]` actively in progress or blocked (explain in handoff) · `[x]` verified completed.

Run `python scripts/next_task.py` for next eligible task and `python scripts/check_plan.py` to audit this ledger.

## Phase 0 — Project governance and architecture

- [x] **TASK-0.1** — [Project governance & task protocol](./tasks/TASK-0.1.md) — depends: none
- [x] **TASK-0.2** — [Repository and Vite/React scaffold](./tasks/TASK-0.2.md) — depends: `0.1`
- [x] **TASK-0.3** — [Domain contracts and architecture decisions](./tasks/TASK-0.3.md) — depends: `0.1`
- [x] **TASK-0.4** — [Unit and browser test infrastructure](./tasks/TASK-0.4.md) — depends: `0.2`; `0.3`
- [x] **TASK-0.5** — [Information architecture and visual system](./tasks/TASK-0.5.md) — depends: `0.2`
- [x] **TASK-0.6** — [Static deploy proof-of-concept](./tasks/TASK-0.6.md) — depends: `0.4`; `0.5`
- [x] **TASK-0.7** — [Blueprint schemas, example contracts and validation](./tasks/TASK-0.7.md) — depends: `0.3`; `0.4`

**Evidence (2026-12-12):** TASK-0.1–0.4 verified with `npm run typecheck`, `npm run lint`, `npm run test` (29 tests), `npm run build`, `npm run test:e2e` (3 tests), `python3 scripts/check_plan.py`, `python3 scripts/verify_examples.py`, `python3 scripts/check_governance.py`, all exit 0. Details in each task file's verification log.

**Evidence (2026-12-12):** TASK-0.5 verified with `npm run typecheck`, `npm run lint`, `npm run test` (85 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, all exit 0.

**Evidence (2026-12-12):** TASK-0.7 verified with `python scripts/verify_examples.py` (exit 0), `python -m unittest discover -s scripts/tests` (27 tests, exit 0), `python scripts/check_plan.py` (exit 0) and the full npm suite (85 unit, 7 E2E tests, all exit 0); tampered fixtures exit 1 as intended.

**Evidence (2026-12-12):** TASK-0.6 verified with `npm run typecheck`, `npm run lint`, `npm run test` (506 tests), `npm run build`, `npm run test:e2e` (10 tests, including the nested-path deploy test), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0. Enabling Pages and running the manual workflow remain owner steps.

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 1 — Deterministic simulation engine

- [x] **TASK-1.1** — [Exact-price market domain primitives](./tasks/TASK-1.1.md) — depends: `0.3`; `0.4`
- [x] **TASK-1.2** — [Seeded random generator and virtual clock](./tasks/TASK-1.2.md) — depends: `1.1`
- [x] **TASK-1.3** — [Price-time priority order book](./tasks/TASK-1.3.md) — depends: `1.1`; `1.2`
- [x] **TASK-1.4** — [Portfolio and cash ledger](./tasks/TASK-1.4.md) — depends: `1.1`; `1.3`
- [x] **TASK-1.5** — [Fair value, volatility and news processes](./tasks/TASK-1.5.md) — depends: `1.2`
- [x] **TASK-1.6** — [Pluggable market-agent system](./tasks/TASK-1.6.md) — depends: `1.3`; `1.5`
- [x] **TASK-1.7** — [Risk rules and position constraints](./tasks/TASK-1.7.md) — depends: `1.4`
- [x] **TASK-1.8** — [Market simulation orchestrator](./tasks/TASK-1.8.md) — depends: `1.4`; `1.6`; `1.7`
- [x] **TASK-1.9** — [Determinism and invariant verification](./tasks/TASK-1.9.md) — depends: `1.8`
- [x] **TASK-1.10** — [Order reservation and ledger reconciliation](./tasks/TASK-1.10.md) — depends: `1.7`; `1.9`; `0.7`

**Evidence (2026-12-12):** TASK-1.1 verified with `npm run typecheck`, `npm run lint`, `npm run test` (138 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests`, all exit 0.

**Evidence (2026-12-12):** TASK-1.2 verified with `npm run typecheck`, `npm run lint`, `npm run test` (164 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

**Evidence (2026-12-12):** TASK-1.3 verified with `npm run typecheck`, `npm run lint`, `npm run test` (180 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

**Evidence (2026-12-12):** TASK-1.4 verified with `npm run typecheck`, `npm run lint`, `npm run test` (200 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

**Evidence (2026-12-12):** TASK-1.5 verified with `npm run typecheck`, `npm run lint`, `npm run test` (230 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 on the final run.

**Evidence (2026-12-12):** TASK-1.7 verified with `npm run typecheck`, `npm run lint`, `npm run test` (246 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

**Evidence (2026-12-12):** TASK-1.6 verified with `npm run typecheck`, `npm run lint`, `npm run test` (254 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 after fixing a first-run type error.

**Evidence (2026-12-12):** TASK-1.8 verified with `npm run typecheck`, `npm run lint`, `npm run test` (301 tests), `npm run build`, `npm run test:e2e` (7 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 after fixing first-run type errors in the new tests.

**Evidence (2026-12-12):** TASK-1.9 verified with `npm run typecheck`, `npm run lint`, `npm run test` (444 tests), `npm run build`, `npm run test:e2e` (8 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 on the final run (one earlier run hit test timeouts under load, fixed).

**Evidence (2026-12-12):** TASK-1.10 verified with `npm run typecheck`, `npm run lint`, `npm run test` (476 tests), `npm run build`, `npm run test:e2e` (8 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 on the final run (one intermediate commit had a load-timeout test failure, fixed in 00d514f).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 2 — Playable browser game

- [x] **TASK-2.1** — [Application shell and navigation](./tasks/TASK-2.1.md) — depends: `0.5`; `0.6`
- [x] **TASK-2.2** — [Guest onboarding and game mode selection](./tasks/TASK-2.2.md) — depends: `2.1`; `1.8`
- [x] **TASK-2.3** — [Accessible bid/ask quote editor](./tasks/TASK-2.3.md) — depends: `2.2`; `1.8`
- [x] **TASK-2.4** — [Price chart and market depth view](./tasks/TASK-2.4.md) — depends: `2.3`
- [x] **TASK-2.5** — [Round controls and virtual-time presentation](./tasks/TASK-2.5.md) — depends: `2.3`; `1.8`
- [x] **TASK-2.6** — [Trade tape, inventory and event feedback](./tasks/TASK-2.6.md) — depends: `2.4`; `2.5`
- [x] **TASK-2.7** — [Complete first playable game loop](./tasks/TASK-2.7.md) — depends: `2.6`; `1.9`
- [x] **TASK-2.8** — [Guided play hints and accessible event debrief](./tasks/TASK-2.8.md) — depends: `2.7`; `1.10`

**Evidence (2026-12-12):** TASK-2.1 verified with `npm run typecheck`, `npm run lint`, `npm run test` (531 tests), `npm run build`, `npm run test:e2e` (15 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0 (one earlier e2e run timed out under load; not reproduced).

**Evidence (2026-12-12):** TASK-2.2 verified with `npm run typecheck`, `npm run lint`, `npm run test` (557 tests), `npm run build`, `npm run test:e2e` (17 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

**Evidence (2026-12-12):** TASK-2.3 verified with `npm run typecheck`, `npm run lint`, `npm run test` (596 tests), `npm run build`, `npm run test:e2e` (20 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`, all exit 0.

Evidence (TASK-2.4, 2026-12-16): typecheck, lint, 618 unit tests, build, 20 browser tests and all Python checks exit 0; see [TASK-2.4](./tasks/TASK-2.4.md).

Evidence (TASK-2.5, 2026-12-16): typecheck, lint, 635 unit tests, build, 21 browser tests and all Python checks exit 0; see [TASK-2.5](./tasks/TASK-2.5.md).

Evidence (TASK-2.6, 2026-12-16): typecheck, lint, 649 unit tests, build, 21 browser tests and all Python checks exit 0; see [TASK-2.6](./tasks/TASK-2.6.md).

Evidence (TASK-2.7, 2026-12-16): typecheck, lint, 661 unit tests, build, 22 browser tests and all Python checks exit 0; see [TASK-2.7](./tasks/TASK-2.7.md).

Evidence (TASK-2.8, 2026-12-16): typecheck, lint, 668 unit tests, build, 25 browser tests and all Python checks exit 0; see [TASK-2.8](./tasks/TASK-2.8.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 3 — Interactive market-making academy

- [x] **TASK-3.1** — [Lesson schema and interactive lesson renderer](./tasks/TASK-3.1.md) — depends: `2.1`
- [x] **TASK-3.2** — [Levels 1–2: basics and fair value](./tasks/TASK-3.2.md) — depends: `3.1`; `2.7`
- [x] **TASK-3.3** — [Levels 3–4: quoting and order book](./tasks/TASK-3.3.md) — depends: `3.2`; `2.7`
- [x] **TASK-3.4** — [Levels 5–6: risk and dynamic markets](./tasks/TASK-3.4.md) — depends: `3.3`
- [x] **TASK-3.5** — [Levels 7–8: quant models and research](./tasks/TASK-3.5.md) — depends: `3.4`
- [x] **TASK-3.6** — [Offline progress and mastery tracking](./tasks/TASK-3.6.md) — depends: `3.1`; `3.2`
- [x] **TASK-3.7** — [Curriculum content and math audit](./tasks/TASK-3.7.md) — depends: `3.5`; `3.6`; `0.7`

Evidence (TASK-3.1, 2026-12-22): typecheck, lint, 721 unit tests, build, 26 browser tests and all Python checks exit 0; see [TASK-3.1](./tasks/TASK-3.1.md).

Evidence (TASK-3.2, 2026-12-22): typecheck, lint, 737 unit tests, build, 27 browser tests and all Python checks exit 0; see [TASK-3.2](./tasks/TASK-3.2.md).

Evidence (TASK-3.3, 2026-12-22): typecheck, lint, 748 unit tests, build, 28 browser tests and all Python checks exit 0; see [TASK-3.3](./tasks/TASK-3.3.md).

Evidence (TASK-3.4, 2026-12-22): typecheck, lint, 756 unit tests, build, 29 browser tests and all Python checks exit 0; see [TASK-3.4](./tasks/TASK-3.4.md).

Evidence (TASK-3.5, 2026-12-22): typecheck, lint, 765 unit tests, build, 29 browser tests and all Python checks exit 0; see [TASK-3.5](./tasks/TASK-3.5.md).

Evidence (TASK-3.6, 2026-12-22): typecheck, lint, 777 unit tests, build, 30 browser tests and all Python checks exit 0; see [TASK-3.6](./tasks/TASK-3.6.md).

Evidence (TASK-3.7, 2026-12-22): typecheck, lint, 782 unit tests, build, 30 browser tests and all Python checks exit 0; see [TASK-3.7](./tasks/TASK-3.7.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 4 — Market scenario design

- [x] **TASK-4.1** — [Versioned scenario contract and loader](./tasks/TASK-4.1.md) — depends: `1.8`; `2.7`
- [x] **TASK-4.2** — [Classic quoting scenarios S01–S02](./tasks/TASK-4.2.md) — depends: `4.1`
- [x] **TASK-4.3** — [Risk scenarios S03–S04](./tasks/TASK-4.3.md) — depends: `4.1`; `1.7`
- [x] **TASK-4.4** — [Shock and liquidity scenarios S05–S06](./tasks/TASK-4.4.md) — depends: `4.1`; `1.5`
- [x] **TASK-4.5** — [Competitor and latency scenarios S07–S08](./tasks/TASK-4.5.md) — depends: `4.1`; `1.6`
- [x] **TASK-4.6** — [High volatility and tournament S09–S10](./tasks/TASK-4.6.md) — depends: `4.2`; `4.3`; `4.4`; `4.5`
- [x] **TASK-4.7** — [Scenario balance, trust and author documentation](./tasks/TASK-4.7.md) — depends: `4.6`
- [x] **TASK-4.8** — [Scenario golden seeds and difficulty audit](./tasks/TASK-4.8.md) — depends: `4.7`; `1.10`

Evidence (TASK-4.1, 2026-12-22): typecheck, lint, 792 unit tests, build, 31 browser tests and all Python checks exit 0; see [TASK-4.1](./tasks/TASK-4.1.md).

Evidence (TASK-4.2, 2026-12-22): typecheck, lint, 808 unit tests, build, 32 browser tests and all Python checks exit 0; see [TASK-4.2](./tasks/TASK-4.2.md).

Evidence (TASK-4.3, 2026-12-23): typecheck, lint, 829 unit tests, build, 33 browser tests and all Python checks exit 0; see [TASK-4.3](./tasks/TASK-4.3.md).

Evidence (TASK-4.4, 2026-12-23): typecheck, lint, 859 unit tests, build, 34 browser tests and all Python checks exit 0; see [TASK-4.4](./tasks/TASK-4.4.md).

Evidence (TASK-4.5, 2026-12-23): typecheck, lint, 891 unit tests, build, 35 browser tests and all Python checks exit 0; see [TASK-4.5](./tasks/TASK-4.5.md).

Evidence (TASK-4.6, 2026-12-23): typecheck, lint, 934 unit tests, build, 36 browser tests and all Python checks exit 0; see [TASK-4.6](./tasks/TASK-4.6.md).

Evidence (TASK-4.7, 2026-12-23): typecheck, lint, 949 unit tests, build, 36 browser tests and all Python checks exit 0; see [TASK-4.7](./tasks/TASK-4.7.md).

Evidence (TASK-4.8, 2026-12-23): typecheck, lint, 993 unit tests, build, 36 browser tests and all Python checks exit 0; see [TASK-4.8](./tasks/TASK-4.8.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 5 — Objective assessment and skill tracking

- [x] **TASK-5.1** — [Question bank and assessment schema](./tasks/TASK-5.1.md) — depends: `3.1`; `0.3`
- [x] **TASK-5.2** — [Deterministic MCQ and numeric grading](./tasks/TASK-5.2.md) — depends: `5.1`
- [x] **TASK-5.3** — [Quiz experience, hints and review](./tasks/TASK-5.3.md) — depends: `5.2`; `2.1`
- [x] **TASK-5.4** — [Timed decision-making examination](./tasks/TASK-5.4.md) — depends: `5.3`; `4.1`
- [x] **TASK-5.5** — [Mastery scoring and practice recommendations](./tasks/TASK-5.5.md) — depends: `5.3`; `3.6`
- [x] **TASK-5.6** — [Launch question set and grading audit](./tasks/TASK-5.6.md) — depends: `5.4`; `5.5`
- [x] **TASK-5.7** — [Assessment coverage and grader adversarial audit](./tasks/TASK-5.7.md) — depends: `5.6`; `3.7`

Evidence (TASK-5.1, 2026-12-23): typecheck, lint, 1033 unit tests, build, 36 browser tests and all Python checks exit 0; see [TASK-5.1](./tasks/TASK-5.1.md).

Evidence (TASK-5.2, 2026-12-23): typecheck, lint, 1067 unit tests, build, 36 browser tests and all Python checks exit 0; see [TASK-5.2](./tasks/TASK-5.2.md).

Evidence (TASK-5.3, 2026-12-23): typecheck, lint, 1077 unit tests, build, 37 browser tests and all Python checks exit 0; see [TASK-5.3](./tasks/TASK-5.3.md).

Evidence (TASK-5.4, 2026-12-23): typecheck, lint, 1084 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-5.4](./tasks/TASK-5.4.md).

Evidence (TASK-5.5, 2026-12-23): typecheck, lint, 1092 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-5.5](./tasks/TASK-5.5.md).

Evidence (TASK-5.6, 2026-12-23): typecheck, lint, 1154 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-5.6](./tasks/TASK-5.6.md).

Evidence (TASK-5.7, 2026-12-23): typecheck, lint, 1168 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-5.7](./tasks/TASK-5.7.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 6 — Replay, analytics and debugging

- [x] **TASK-6.1** — [Event log serialization and replay controls](./tasks/TASK-6.1.md) — depends: `1.9`; `2.7`
- [x] **TASK-6.2** — [Performance analytics and risk metrics](./tasks/TASK-6.2.md) — depends: `6.1`
- [x] **TASK-6.3** — [Reference bots and fair benchmark comparisons](./tasks/TASK-6.3.md) — depends: `6.2`; `4.7`
- [x] **TASK-6.4** — [Rule-based educational diagnostics](./tasks/TASK-6.4.md) — depends: `6.2`
- [x] **TASK-6.5** — [Results, charts and run comparison](./tasks/TASK-6.5.md) — depends: `6.3`; `6.4`
- [x] **TASK-6.6** — [Import/export and client-side persistence](./tasks/TASK-6.6.md) — depends: `6.1`; `6.5`
- [x] **TASK-6.7** — [Replay hardening and malformed-import testing](./tasks/TASK-6.7.md) — depends: `6.6`; `0.7`

Evidence (TASK-6.1, 2026-12-23): typecheck, lint, 1281 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-6.1](./tasks/TASK-6.1.md).

Evidence (TASK-6.2, 2026-12-23): typecheck, lint, 1290 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-6.2](./tasks/TASK-6.2.md).

Evidence (TASK-6.3, 2026-12-23): typecheck, lint, 1296 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-6.3](./tasks/TASK-6.3.md).

Evidence (TASK-6.4, 2026-12-23): typecheck, lint, 1305 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-6.4](./tasks/TASK-6.4.md).

Evidence (TASK-6.5, 2026-12-23): typecheck, lint, 1310 unit tests, build, 38 browser tests and all Python checks exit 0; see [TASK-6.5](./tasks/TASK-6.5.md).

Evidence (TASK-6.6, 2026-12-23): typecheck, lint, 1320 unit tests, build, 39 browser tests and all Python checks exit 0; see [TASK-6.6](./tasks/TASK-6.6.md).

Evidence (TASK-6.7, 2026-12-23): typecheck, lint, 1330 unit tests, build, 39 browser tests and all Python checks exit 0; see [TASK-6.7](./tasks/TASK-6.7.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 7 — Daily challenge and shareable play

- [x] **TASK-7.1** — [Offline daily UTC challenge selection](./tasks/TASK-7.1.md) — depends: `4.7`; `6.3`
- [x] **TASK-7.2** — [Challenge share codes and deep links](./tasks/TASK-7.2.md) — depends: `7.1`; `6.6`
- [x] **TASK-7.3** — [Personal bests and local achievements](./tasks/TASK-7.3.md) — depends: `7.1`; `3.6`
- [x] **TASK-7.4** — [Community scenario import and sandboxing](./tasks/TASK-7.4.md) — depends: `4.1`; `6.6`
- [x] **TASK-7.5** — [Sharing UX and honest community design](./tasks/TASK-7.5.md) — depends: `7.2`; `7.3`
- [x] **TASK-7.6** — [UTC daily challenge and local-score fairness](./tasks/TASK-7.6.md) — depends: `7.5`; `6.7`

Evidence (TASK-7.1, 2026-12-23): typecheck, lint, 1339 unit tests, build, 40 browser tests and all Python checks exit 0; see [TASK-7.1](./tasks/TASK-7.1.md).

Evidence (TASK-7.2, 2026-12-23): typecheck, lint, 1347 unit tests, build, 41 browser tests and all Python checks exit 0; see [TASK-7.2](./tasks/TASK-7.2.md).

Evidence (TASK-7.3, 2026-12-23): typecheck, lint, 1355 unit tests, build, 41 browser tests and all Python checks exit 0; see [TASK-7.3](./tasks/TASK-7.3.md).

Evidence (TASK-7.4, 2026-12-23): typecheck, lint, 1363 unit tests, build, 42 browser tests and all Python checks exit 0; see [TASK-7.4](./tasks/TASK-7.4.md).

Evidence (TASK-7.5, 2026-12-23): typecheck, lint, 1366 unit tests, build, 42 browser tests and all Python checks exit 0; see [TASK-7.5](./tasks/TASK-7.5.md).

Evidence (TASK-7.6, 2026-12-23): typecheck, lint, 1371 unit tests, build, 45 browser tests and all Python checks exit 0; see [TASK-7.6](./tasks/TASK-7.6.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 8 — Accessibility, privacy and English-only polish

- [x] **TASK-8.1** — [English-only editorial and content audit](./tasks/TASK-8.1.md) — depends: `2.7`; `3.2`
- [x] **TASK-8.2** — [Responsive and accessibility audit](./tasks/TASK-8.2.md) — depends: `2.7`; `5.3`
- [x] **TASK-8.3** — [Reduced motion, screen reader and keyboard controls](./tasks/TASK-8.3.md) — depends: `8.2`
- [x] **TASK-8.4** — [Offline PWA and resilient storage](./tasks/TASK-8.4.md) — depends: `6.6`; `8.1`
- [x] **TASK-8.5** — [Performance and rendering optimization](./tasks/TASK-8.5.md) — depends: `6.1`; `8.4`
- [x] **TASK-8.6** — [Security, privacy and dependency review](./tasks/TASK-8.6.md) — depends: `8.4`; `7.4`
- [x] **TASK-8.7** — [Cross-browser quality and release candidate gate](./tasks/TASK-8.7.md) — depends: `8.3`; `8.5`; `8.6`
- [x] **TASK-8.8** — [English-only product and static privacy gate](./tasks/TASK-8.8.md) — depends: `8.7`; `3.7`; `5.7`

Evidence (TASK-8.1, 2026-12-23): typecheck, lint, 1391 unit tests, build, 50 browser tests and all Python checks exit 0; see [TASK-8.1](./tasks/TASK-8.1.md).

Evidence (TASK-8.2, 2026-12-23): typecheck, lint, 1393 unit tests, build, 83 browser tests and all Python checks exit 0; see [TASK-8.2](./tasks/TASK-8.2.md).

Evidence (TASK-8.3, 2026-12-23): typecheck, lint, 1400 unit tests, build, 87 browser tests and all Python checks exit 0; see [TASK-8.3](./tasks/TASK-8.3.md).

Evidence (TASK-8.4, 2026-12-23): typecheck, lint, 1406 unit tests, build, 89 browser tests and all Python checks exit 0; see [TASK-8.4](./tasks/TASK-8.4.md).

Evidence (TASK-8.5, 2026-12-23): typecheck, lint, 1411 unit tests, build, 91 browser tests and all Python checks exit 0; see [TASK-8.5](./tasks/TASK-8.5.md).

Evidence (TASK-8.6, 2026-12-23): typecheck, lint, 1424 unit tests, build, 93 browser tests and all Python checks exit 0; see [TASK-8.6](./tasks/TASK-8.6.md).

Evidence (TASK-8.7, 2026-12-23): typecheck, lint, 1424 unit tests, build, 102 browser tests and all Python checks exit 0; see [TASK-8.7](./tasks/TASK-8.7.md).

Evidence (TASK-8.8, 2026-12-23): typecheck, lint, 1424 unit tests, build, 106 browser tests and all Python checks exit 0; see [TASK-8.8](./tasks/TASK-8.8.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 9 — Open-source release and deployment

- [x] **TASK-9.1** — [Comprehensive GitHub Actions CI](./tasks/TASK-9.1.md) — depends: `8.7`
- [x] **TASK-9.2** — [GitHub Pages production deployment](./tasks/TASK-9.2.md) — depends: `9.1`; `0.6`
- [x] **TASK-9.3** — [Open-source README, demos and onboarding](./tasks/TASK-9.3.md) — depends: `9.2`
- [x] **TASK-9.4** — [OSS policy, licensing and contribution system](./tasks/TASK-9.4.md) — depends: `9.3`
- [x] **TASK-9.5** — [v1 release audit and publish checklist](./tasks/TASK-9.5.md) — depends: `9.4`; `5.6`; `6.6`; `7.5`
- [x] **TASK-9.6** — [Contributor onboarding and playable open-source launch](./tasks/TASK-9.6.md) — depends: `9.5`; `8.8`

Evidence (TASK-9.1, 2026-12-26): typecheck, lint, 1427 unit tests, build, 106 browser tests and all Python checks exit 0; see [TASK-9.1](./tasks/TASK-9.1.md).

Evidence (TASK-9.2 to 9.4, 2026-12-26): Pages deploy run 51956981203 green (build, deploy, live smoke test); live smoke test also passed from a local machine in three browsers; 1433 unit and 107 browser tests exit 0 before the push; see the task files.

Evidence (TASK-9.5, 2026-12-26): release audit, golden demo, release notes and live checks; owner-approved release 1.0.0 deployed (run 51968128310 green) and tagged `v1.0.0` on d19bd17.

Evidence (TASK-9.6, 2026-12-26): typecheck, lint, 1440 unit tests, build, 107 browser tests and all Python checks exit 0; see [TASK-9.6](./tasks/TASK-9.6.md).

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 10 — Future feature proposals (RFC only)

- [ ] **TASK-10.1** — [Optional safe strategy builder DSL](./tasks/TASK-10.1.md) — depends: `9.5`
- [ ] **TASK-10.2** — [Optional real-time multiplayer arenas](./tasks/TASK-10.2.md) — depends: `9.5`
- [ ] **TASK-10.3** — [Optional verified leaderboard service](./tasks/TASK-10.3.md) — depends: `9.5`
- [ ] **TASK-10.4** — [Optional historical public market data adapter](./tasks/TASK-10.4.md) — depends: `9.5`
- [ ] **TASK-10.5** — [Optional advanced financial products and markets](./tasks/TASK-10.5.md) — depends: `9.5`
- [ ] **TASK-10.6** — [Optional AI teaching assistant](./tasks/TASK-10.6.md) — depends: `9.5`

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 11 — Advanced simulation research lab (optional)

- [ ] **TASK-11.1** — [Advanced deterministic latency and queue analysis](./tasks/TASK-11.1.md) — depends: `9.6`
- [ ] **TASK-11.2** — [Calibratable synthetic agent distributions](./tasks/TASK-11.2.md) — depends: `11.1`
- [ ] **TASK-11.3** — [Safe declarative strategy scripting](./tasks/TASK-11.3.md) — depends: `10.1`; `11.1`
- [ ] **TASK-11.4** — [Strategy experiment runner and parameter sweeps](./tasks/TASK-11.4.md) — depends: `11.2`; `11.3`
- [ ] **TASK-11.5** — [Two-asset hedging educational prototype](./tasks/TASK-11.5.md) — depends: `11.4`
- [ ] **TASK-11.6** — [Post-fill markout and adverse-selection explorer](./tasks/TASK-11.6.md) — depends: `11.1`; `6.2`
- [ ] **TASK-11.7** — [Synthetic market data laboratory](./tasks/TASK-11.7.md) — depends: `11.2`; `10.4`
- [ ] **TASK-11.8** — [Advanced research lab release audit](./tasks/TASK-11.8.md) — depends: `11.4`; `11.5`; `11.6`; `11.7`

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

## Phase 12 — Community creators and scenario packs (optional)

- [ ] **TASK-12.1** — [In-browser scenario authoring wizard](./tasks/TASK-12.1.md) — depends: `9.6`; `7.4`
- [ ] **TASK-12.2** — [Community scenario pack validation](./tasks/TASK-12.2.md) — depends: `12.1`
- [ ] **TASK-12.3** — [Interactive lesson authoring tools](./tasks/TASK-12.3.md) — depends: `12.1`; `3.7`
- [ ] **TASK-12.4** — [Portable pack sharing and import](./tasks/TASK-12.4.md) — depends: `12.2`; `12.3`
- [ ] **TASK-12.5** — [Arena challenge packs and local leagues](./tasks/TASK-12.5.md) — depends: `7.6`; `12.4`
- [ ] **TASK-12.6** — [Contributor toolkit and documentation microsite](./tasks/TASK-12.6.md) — depends: `9.6`; `12.4`
- [ ] **TASK-12.7** — [Community extension release review](./tasks/TASK-12.7.md) — depends: `11.8`; `12.5`; `12.6`

**Phase verification:** Not run. **Phase sign-off:** Pending.

---

