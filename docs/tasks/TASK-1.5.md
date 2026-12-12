# TASK-1.5 — Fair value, volatility and news processes

| Field | Value |
|---|---|
| **ID** | `TASK-1.5` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.2](./TASK-1.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Generate controllable synthetic market regimes.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.5.1** — Implement bounded baseline fair-value process.
- [x] **1.5.2** — Define seeded noise, drift and volatility profiles.
- [x] **1.5.3** — Support scheduled shocks and post-shock diagnostics.
- [x] **1.5.4** — Separate observable market price from latent value.
- [x] **1.5.5** — Reject impossible or nonfinite scenario parameters.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] A fixed seed reproduces identical paths.
- [x] News shocks change value only at configured timestamps.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** A fixed seed reproduces identical paths.
- **Verification 2:** News shocks change value only at configured timestamps.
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
| Implementation summary | Bounded integer fair-value process (mean reversion toward an anchor, uniform seeded noise, probabilistic drift, clamp to bounds), volatility regimes by start time, scheduled public/private news shocks that move value and anchor exactly at their timestamp, post-shock diagnostics, a public projection that drops every private event, an observable mid derived only from the public book, author-facing parameter validation that reports all problems, and a mapping from v1 scenario `eventModel`. The path is exogenous and generated from its own PRNG substream. |
| Files created/modified | src/core/market/{fairValue,index}.ts; src/core/market/fairValue.test.ts; docs/ENGINE_FORMAL_SPEC.md (implemented model) |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 14 files / 230 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | Final run: all exit 0. The first full run had `npm run typecheck` and `npm run build` exit 2 (and `npm run test:e2e` exit 1, because it builds first) due to a reduce typing error in the new test; fixed and re-run. |
| Edge cases covered | Same seed gives an identical path, different seed differs; one event per step; bounds hold under high volatility; per-step move never exceeds volatility; zero parameters keep value constant; full drift moves exactly 1 tick per step; mean reversion halves average distance versus a free walk on the same noise; regime switch at its start time; shocks change value only at configured timestamps (including a non-step time), are clamped, and are not undone by reversion; diagnostics; public projection has no fair value and no private headline; path independent of anything but config and its own stream; 16 invalid-parameter cases (NaN, Infinity, fractional, inverted bounds, unordered regimes, duplicate/late/zero shocks, bad visibility, too many steps). |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | The scenario schema has no shock list yet; shocks are passed explicitly until a schema version adds them. Parameters are illustrative, not balanced; balancing belongs to scenario authoring. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Pin volatility and shock model assumptions with seed test vectors.
- [ ] No news/private signals leak to the public state prior to reveal.

These items are mandatory acceptance obligations, not optional suggestions.
