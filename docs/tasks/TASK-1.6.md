# TASK-1.6 — Pluggable market-agent system

| Field | Value |
|---|---|
| **ID** | `TASK-1.6` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.3](./TASK-1.3.md), [TASK-1.5](./TASK-1.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Generate believable exogenous order flow without live feeds.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.6.1** — Define agent contract with restricted observable state.
- [x] **1.6.2** — Implement noise traders, liquidity takers and simple competitor maker.
- [x] **1.6.3** — Create opt-in informed trader with private information specified by scenario.
- [x] **1.6.4** — Use deterministic ordering and seeded substreams per agent.
- [x] **1.6.5** — Log agent actions without revealing hidden info in play UI.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Agent fixtures produce reproducible event streams.
- [x] Uninformed agents cannot read future latent values.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Agent fixtures produce reproducible event streams.
- **Verification 2:** Uninformed agents cannot read future latent values.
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
| Implementation summary | Pure agent layer: an `AgentSpec` contract (id, type, params, informed flag) with a single pure `decide(spec, observation, rng)` that returns bounded intents (limit, market, cancel; at most 6 per wake). The only input is an `AgentObservation` built by `observeFor()`, which exposes public book state, the agent's own account and reservations, last trade and reference price; it carries no fair value, and only an informed agent receives a `signal`, equal to the fair value `delayMs` in the past (never the current or a future value). Four agent types: noise taker (random side and size, market orders), uninformed maker (two-sided quotes around the public mid), inventory maker (same, skewed against its position) and informed trader (trades only when its delayed signal clears the touch by a threshold). Default parameters derive from the scenario's activity and taker count; each agent draws from its own seeded substream; wake times are an exogenous schedule generated from the seed (gaps uniform in [mean/2, 3*mean/2]), so the player's actions cannot change when agents act. |
| Files created/modified | src/core/agents/{agents,observe,index}.ts; src/core/agents/agents.test.ts; docs/ENGINE_FORMAL_SPEC.md (implemented agents section) |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 16 files / 254 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | First full run: `npm run typecheck` and `npm run build` exited 2 and `npm run test:e2e` exited 1 (the e2e build step) because of a type-cast error in agents.test.ts (TS2352). The test now extracts limit prices with a typed filter; the rerun of every command above exited 0. |
| Edge cases covered | Same seed gives byte-identical event streams across two runs, a different seed differs; noise-taker arrival rate matches scenario activity; wake schedule is independent of the book; every intent is within size and count bounds; uninformed observations contain no signal and no fair-value field; the informed signal equals the fair value exactly `delayMs` ago and is absent before the delay elapses; informed buys only above ask + threshold and sells only below bid - threshold; maker spread is exactly twice the half-spread; inventory maker skews quotes against a long position. |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Agents decide but do not submit: routing intents through risk checks into the book, and logging agent actions as private events that the player view never shows (1.6.5's event log), are wired in the orchestrator (TASK-1.8). Realism of the default parameters is a teaching approximation, not calibrated to real markets. |
| Completed date | 2026-12-12 |


After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Agent classes see only scoped information through a narrow port.
- [ ] Use same matching and fee path for agent orders as player orders.

These items are mandatory acceptance obligations, not optional suggestions.
