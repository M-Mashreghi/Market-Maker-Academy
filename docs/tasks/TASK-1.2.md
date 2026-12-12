# TASK-1.2 — Seeded random generator and virtual clock

| Field | Value |
|---|---|
| **ID** | `TASK-1.2` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.1](./TASK-1.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Ensure identical scenarios replay identically on all platforms.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.2.1** — Create portable seeded PRNG with reference vectors.
- [x] **1.2.2** — Build monotonic virtual clock with event sequence IDs.
- [x] **1.2.3** — Implement stable event ordering for same timestamp.
- [x] **1.2.4** — Ban Math.random and Date.now inside engine decisions.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Same seed and actions yield identical event vectors.
- [x] Event ordering does not depend on UI frame rate.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Same seed and actions yield identical event vectors.
- **Verification 2:** Event ordering does not depend on UI frame rate.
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
| Implementation summary | `mma-sfc32-v1` PRNG exactly as ADR-0007 specifies (FNV-1a seed normalization with four salts, 12 warm-up rounds, named substreams, immutable state, unbiased rejection-sampled bounded integers). Monotonic virtual clock with gap-free sequence ids. Immutable event queue ordered by (time, priority class, sequence) with `drainUntil`. Vectors pinned in `prng-vectors.json` and reproduced by an independent Python implementation. |
| Files created/modified | src/core/engine/{prng,clock,eventQueue,index}.ts; src/core/engine/prng-vectors.json; src/core/engine/{prng,clock-queue}.test.ts; scripts/reference/prng_reference.py; scripts/tests/test_prng_reference.py; docs/ENGINE_FORMAL_SPEC.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0; core bans Math.random, Date, timers); `npm run test` (exit 0, 11 files / 164 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | All exit 0. |
| Edge cases covered | First 20 outputs pinned for 3 seeds (ASCII, date-style, and non-ASCII with a 4-byte character) and 2 substreams; rejection sampling with a 3e9 bound; empty, 257-code-point, lone-surrogate and non-string seeds rejected; 256 emoji (512 UTF-16 units) accepted; chi-square uniformity check; clock regression and fractional time rejected; scheduling in the past rejected; priority bounds; ties resolved by scheduling order. Acceptance: identical event vectors for the same seed; different seed differs; identical order when drained in 1/16/33/5000 ms frames; spies prove Math.random and Date.now are never called. |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md (implemented primitives), docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Queue insertion is O(n) (array copy); fine at current scale, revisit with profiling in later engine tasks. No floating-point draws are defined yet; add them only with pinned vectors. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Version the PRNG algorithm; pin first 20 outputs for at least two seeds.
- [ ] Order simultaneous virtual timestamps by stable tie-break; UI frame timing may not change results.

These items are mandatory acceptance obligations, not optional suggestions.
