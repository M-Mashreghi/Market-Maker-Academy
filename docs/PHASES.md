# Phases and hard acceptance gates

This project is a documentation-only blueprint. All implementation gates begin pending. Do not claim app functionality until real tests and user journeys have been executed.

## Phase 0 — Project governance and architecture

**Goal:** Architecture, test baseline and automated plan validation.
**Status:** Pending. **Tasks:** 7. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-0.1](./tasks/TASK-0.1.md): Project governance & task protocol
- [ ] [TASK-0.2](./tasks/TASK-0.2.md): Repository and Vite/React scaffold
- [ ] [TASK-0.3](./tasks/TASK-0.3.md): Domain contracts and architecture decisions
- [ ] [TASK-0.4](./tasks/TASK-0.4.md): Unit and browser test infrastructure
- [ ] [TASK-0.5](./tasks/TASK-0.5.md): Information architecture and visual system
- [ ] [TASK-0.6](./tasks/TASK-0.6.md): Static deploy proof-of-concept
- [ ] [TASK-0.7](./tasks/TASK-0.7.md): Blueprint schemas, example contracts and validation

**Hard gate:** Plan checker and fixture validator pass; scaffold builds after TASK-0.2; no unauthorized service dependencies.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 1 — Deterministic simulation engine

**Goal:** Credible seeded limit order book and cash ledger.
**Status:** Pending. **Tasks:** 10. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-1.1](./tasks/TASK-1.1.md): Exact-price market domain primitives
- [ ] [TASK-1.2](./tasks/TASK-1.2.md): Seeded random generator and virtual clock
- [ ] [TASK-1.3](./tasks/TASK-1.3.md): Price-time priority order book
- [ ] [TASK-1.4](./tasks/TASK-1.4.md): Portfolio and cash ledger
- [ ] [TASK-1.5](./tasks/TASK-1.5.md): Fair value, volatility and news processes
- [ ] [TASK-1.6](./tasks/TASK-1.6.md): Pluggable market-agent system
- [ ] [TASK-1.7](./tasks/TASK-1.7.md): Risk rules and position constraints
- [ ] [TASK-1.8](./tasks/TASK-1.8.md): Market simulation orchestrator
- [ ] [TASK-1.9](./tasks/TASK-1.9.md): Determinism and invariant verification
- [ ] [TASK-1.10](./tasks/TASK-1.10.md): Order reservation and ledger reconciliation

**Hard gate:** FIFO, reservation and overflow invariants; reproducibility fixture; hidden-state boundaries.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 2 — Playable browser game

**Goal:** One real market session in the browser from landing to result.
**Status:** Pending. **Tasks:** 8. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-2.1](./tasks/TASK-2.1.md): Application shell and navigation
- [ ] [TASK-2.2](./tasks/TASK-2.2.md): Guest onboarding and game mode selection
- [ ] [TASK-2.3](./tasks/TASK-2.3.md): Accessible bid/ask quote editor
- [ ] [TASK-2.4](./tasks/TASK-2.4.md): Price chart and market depth view
- [ ] [TASK-2.5](./tasks/TASK-2.5.md): Round controls and virtual-time presentation
- [ ] [TASK-2.6](./tasks/TASK-2.6.md): Trade tape, inventory and event feedback
- [ ] [TASK-2.7](./tasks/TASK-2.7.md): Complete first playable game loop
- [ ] [TASK-2.8](./tasks/TASK-2.8.md): Guided play hints and accessible event debrief

**Hard gate:** Guest E2E with actual engine fills; accessibility and no-fills experience.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 3 — Interactive market-making academy

**Goal:** 24 mathematically reviewed English lessons.
**Status:** Pending. **Tasks:** 7. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-3.1](./tasks/TASK-3.1.md): Lesson schema and interactive lesson renderer
- [ ] [TASK-3.2](./tasks/TASK-3.2.md): Levels 1–2: basics and fair value
- [ ] [TASK-3.3](./tasks/TASK-3.3.md): Levels 3–4: quoting and order book
- [ ] [TASK-3.4](./tasks/TASK-3.4.md): Levels 5–6: risk and dynamic markets
- [ ] [TASK-3.5](./tasks/TASK-3.5.md): Levels 7–8: quant models and research
- [ ] [TASK-3.6](./tasks/TASK-3.6.md): Offline progress and mastery tracking
- [ ] [TASK-3.7](./tasks/TASK-3.7.md): Curriculum content and math audit

**Hard gate:** L01-L24 content validation, interactive practice, offline progress and correct formulas.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 4 — Market scenario design

**Goal:** Ten balanced and deterministic market situations.
**Status:** Pending. **Tasks:** 8. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-4.1](./tasks/TASK-4.1.md): Versioned scenario contract and loader
- [ ] [TASK-4.2](./tasks/TASK-4.2.md): Classic quoting scenarios S01–S02
- [ ] [TASK-4.3](./tasks/TASK-4.3.md): Risk scenarios S03–S04
- [ ] [TASK-4.4](./tasks/TASK-4.4.md): Shock and liquidity scenarios S05–S06
- [ ] [TASK-4.5](./tasks/TASK-4.5.md): Competitor and latency scenarios S07–S08
- [ ] [TASK-4.6](./tasks/TASK-4.6.md): High volatility and tournament S09–S10
- [ ] [TASK-4.7](./tasks/TASK-4.7.md): Scenario balance, trust and author documentation
- [ ] [TASK-4.8](./tasks/TASK-4.8.md): Scenario golden seeds and difficulty audit

**Hard gate:** S01-S10 golden-seed runs, reference bots, hidden-signal audit and documented assumptions.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 5 — Objective assessment and skill tracking

**Goal:** Objective exam and mastery with 60+ reviewed questions.
**Status:** Pending. **Tasks:** 7. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-5.1](./tasks/TASK-5.1.md): Question bank and assessment schema
- [ ] [TASK-5.2](./tasks/TASK-5.2.md): Deterministic MCQ and numeric grading
- [ ] [TASK-5.3](./tasks/TASK-5.3.md): Quiz experience, hints and review
- [ ] [TASK-5.4](./tasks/TASK-5.4.md): Timed decision-making examination
- [ ] [TASK-5.5](./tasks/TASK-5.5.md): Mastery scoring and practice recommendations
- [ ] [TASK-5.6](./tasks/TASK-5.6.md): Launch question set and grading audit
- [ ] [TASK-5.7](./tasks/TASK-5.7.md): Assessment coverage and grader adversarial audit

**Hard gate:** Numeric and MCQ answer audit; fairness disclosure; graded E2E.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 6 — Replay, analytics and debugging

**Goal:** Event-accurate replay, risk diagnostics and exports.
**Status:** Pending. **Tasks:** 7. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-6.1](./tasks/TASK-6.1.md): Event log serialization and replay controls
- [ ] [TASK-6.2](./tasks/TASK-6.2.md): Performance analytics and risk metrics
- [ ] [TASK-6.3](./tasks/TASK-6.3.md): Reference bots and fair benchmark comparisons
- [ ] [TASK-6.4](./tasks/TASK-6.4.md): Rule-based educational diagnostics
- [ ] [TASK-6.5](./tasks/TASK-6.5.md): Results, charts and run comparison
- [ ] [TASK-6.6](./tasks/TASK-6.6.md): Import/export and client-side persistence
- [ ] [TASK-6.7](./tasks/TASK-6.7.md): Replay hardening and malformed-import testing

**Hard gate:** Digest equality, corrupted import rejections, event-linked insights.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 7 — Daily challenge and shareable play

**Goal:** Repeatable offline date-seeded challenges.
**Status:** Pending. **Tasks:** 6. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-7.1](./tasks/TASK-7.1.md): Offline daily UTC challenge selection
- [ ] [TASK-7.2](./tasks/TASK-7.2.md): Challenge share codes and deep links
- [ ] [TASK-7.3](./tasks/TASK-7.3.md): Personal bests and local achievements
- [ ] [TASK-7.4](./tasks/TASK-7.4.md): Community scenario import and sandboxing
- [ ] [TASK-7.5](./tasks/TASK-7.5.md): Sharing UX and honest community design
- [ ] [TASK-7.6](./tasks/TASK-7.6.md): UTC daily challenge and local-score fairness

**Hard gate:** UTC-boundary tests; local-only score disclosure; sharing round-trip.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 8 — Accessibility, privacy and English-only polish

**Goal:** Fast, safe, accessible English-only release candidate.
**Status:** Pending. **Tasks:** 8. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-8.1](./tasks/TASK-8.1.md): English-only editorial and content audit
- [ ] [TASK-8.2](./tasks/TASK-8.2.md): Responsive and accessibility audit
- [ ] [TASK-8.3](./tasks/TASK-8.3.md): Reduced motion, screen reader and keyboard controls
- [ ] [TASK-8.4](./tasks/TASK-8.4.md): Offline PWA and resilient storage
- [ ] [TASK-8.5](./tasks/TASK-8.5.md): Performance and rendering optimization
- [ ] [TASK-8.6](./tasks/TASK-8.6.md): Security, privacy and dependency review
- [ ] [TASK-8.7](./tasks/TASK-8.7.md): Cross-browser quality and release candidate gate
- [ ] [TASK-8.8](./tasks/TASK-8.8.md): English-only product and static privacy gate

**Hard gate:** Manual keyboard/a11y/privacy scan plus no unauthorized network behavior.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 9 — Open-source release and deployment

**Goal:** Public maintainable open-source project, only after approval.
**Status:** Pending. **Tasks:** 6. **Release:** v1.

**Dependencies and deliverables**

- [ ] [TASK-9.1](./tasks/TASK-9.1.md): Comprehensive GitHub Actions CI
- [ ] [TASK-9.2](./tasks/TASK-9.2.md): GitHub Pages production deployment
- [ ] [TASK-9.3](./tasks/TASK-9.3.md): Open-source README, demos and onboarding
- [ ] [TASK-9.4](./tasks/TASK-9.4.md): OSS policy, licensing and contribution system
- [ ] [TASK-9.5](./tasks/TASK-9.5.md): v1 release audit and publish checklist
- [ ] [TASK-9.6](./tasks/TASK-9.6.md): Contributor onboarding and playable open-source launch

**Hard gate:** Actual deploy smoke, README, license, docs, contributor onboarding and final audit.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 10 — Future feature proposals (RFC only)

**Goal:** Document proposals, not code, for features outside v1.
**Status:** Pending. **Tasks:** 6. **Release:** post-v1-rfc.

**Dependencies and deliverables**

- [ ] [TASK-10.1](./tasks/TASK-10.1.md): Optional safe strategy builder DSL
- [ ] [TASK-10.2](./tasks/TASK-10.2.md): Optional real-time multiplayer arenas
- [ ] [TASK-10.3](./tasks/TASK-10.3.md): Optional verified leaderboard service
- [ ] [TASK-10.4](./tasks/TASK-10.4.md): Optional historical public market data adapter
- [ ] [TASK-10.5](./tasks/TASK-10.5.md): Optional advanced financial products and markets
- [ ] [TASK-10.6](./tasks/TASK-10.6.md): Optional AI teaching assistant

**Hard gate:** Approved RFCs only; no paid APIs, server or trading additions without explicit scope approval.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 11 — Advanced simulation research lab (optional)

**Goal:** Optional high-fidelity synthetic experiments and controlled strategy DSL.
**Status:** Pending. **Tasks:** 8. **Release:** post-v1-rfc.

**Dependencies and deliverables**

- [ ] [TASK-11.1](./tasks/TASK-11.1.md): Advanced deterministic latency and queue analysis
- [ ] [TASK-11.2](./tasks/TASK-11.2.md): Calibratable synthetic agent distributions
- [ ] [TASK-11.3](./tasks/TASK-11.3.md): Safe declarative strategy scripting
- [ ] [TASK-11.4](./tasks/TASK-11.4.md): Strategy experiment runner and parameter sweeps
- [ ] [TASK-11.5](./tasks/TASK-11.5.md): Two-asset hedging educational prototype
- [ ] [TASK-11.6](./tasks/TASK-11.6.md): Post-fill markout and adverse-selection explorer
- [ ] [TASK-11.7](./tasks/TASK-11.7.md): Synthetic market data laboratory
- [ ] [TASK-11.8](./tasks/TASK-11.8.md): Advanced research lab release audit

**Hard gate:** Independent correctness, stability, user-approved design ADR and security gates.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

## Phase 12 — Community creators and scenario packs (optional)

**Goal:** Optional safe community-authored scenarios and lessons.
**Status:** Pending. **Tasks:** 7. **Release:** post-v1-rfc.

**Dependencies and deliverables**

- [ ] [TASK-12.1](./tasks/TASK-12.1.md): In-browser scenario authoring wizard
- [ ] [TASK-12.2](./tasks/TASK-12.2.md): Community scenario pack validation
- [ ] [TASK-12.3](./tasks/TASK-12.3.md): Interactive lesson authoring tools
- [ ] [TASK-12.4](./tasks/TASK-12.4.md): Portable pack sharing and import
- [ ] [TASK-12.5](./tasks/TASK-12.5.md): Arena challenge packs and local leagues
- [ ] [TASK-12.6](./tasks/TASK-12.6.md): Contributor toolkit and documentation microsite
- [ ] [TASK-12.7](./tasks/TASK-12.7.md): Community extension release review

**Hard gate:** Content-pack security, deterministic validation and licensed contributor workflow.

- [ ] All required subtasks verified and task logs have exact command evidence.
- [ ] `python scripts/check_plan.py` and applicable product tests pass.
- [ ] No blocker or stop-the-line defect remains.

---

