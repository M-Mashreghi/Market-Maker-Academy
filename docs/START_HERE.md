# Start here: implementation map (English-only)

**Package status:** documentation and reference fixtures, not a running application. The full game must be implemented by the execution agent. See `README.md` for the user-facing concept and `GETTING_STARTED.md` for setup.

## Delivery intent
Deliver an original, polished, free and open-source **browser-only market-making game**. A new visitor starts playing without creating an account; a returning player can learn, replay and improve strategies. The game is educational, simulated and does not place real-money orders.

## Priority order — avoid building a documentation-only product
1. **Playable vertical slice:** pure deterministic engine, first reliable market, quote/size controls, fills, portfolio ledger, end-of-round debrief.
2. **Teaching loop:** interactive lessons, contextual hints, truthful numeric feedback.
3. **Repeatable play:** rich scenario library, tests, replay and diagnostics.
4. **Retention without accounts:** local progress, shareable seeded daily challenges, content packs.
5. **Polish/release:** responsive UI, keyboard access, offline play, public GitHub Pages build, contributor onboarding.

## Read order for Claude Code
1. `CLAUDE.md` and `docs/RULES.md` — non-negotiable rules.
2. `docs/TASKS.md` and `docs/HANDOFF.md` — actual status and next eligible task.
3. `docs/PRODUCT.md`, `docs/ENGINE_FORMAL_SPEC.md`, `docs/ARCHITECTURE.md` — product and domain contracts.
4. Current `docs/tasks/TASK-X.Y.md` — atomic deliverable and test gate.
5. `docs/RELEASE_GATES.md` — milestones; reference specs as needed.

## Decision hierarchy
- Product goal, constraints and no-trading boundary: `docs/PRODUCT.md`.
- Code invariants and public interfaces: `docs/ENGINE_FORMAL_SPEC.md` and `docs/DATA_CONTRACTS.md`.
- Per-task work: `docs/tasks/TASK-X.Y.md`.
- Dependency graph: `docs/tasks/index.json`.
- Real completion status: `docs/TASKS.md`.
- Current session continuation: `docs/HANDOFF.md`.
- Any architecture change requires an ADR before the deviation.

## Non-goals
Never add subscriptions, advertisements, KYC, broker APIs, real-time market feeds, secret API tokens, accounts, compulsory cloud services, or an untrusted-code execution service to the initial project. Global verified rankings and multiplayer are not possible from an untrusted static front end alone.

## Plan verification
`python scripts/check_plan.py`, `python scripts/next_task.py`, `python scripts/verify_examples.py`. These are blueprint tests. App-level tests are expected only after Phase 0 implementation.
