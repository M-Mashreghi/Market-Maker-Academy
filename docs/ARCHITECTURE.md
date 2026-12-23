# Technical Architecture — Browser-first, deterministic market-making academy

## System boundaries
The entire v1 application is a static client SPA built with **Vite, React, strict TypeScript**. It ships curated, validated built-in JSON/TS content. All simulation runs happen on-device. Local progress/runs are optional and stored in IndexedDB. There is **no backend, account, paid API, broker or secret**.

```mermaid
flowchart TD
    UI[React Views / Input / Accessibility] --> APP[Application Controller / Validated Commands]
    APP --> CORE[Pure TypeScript Market Core]
    CORE --> EVENT[Deterministic Event Queue / PRNG]
    CORE --> BOOK[Price-time Order Book]
    CORE --> PORT[Portfolio / Risk / Metrics]
    UI --> CONTENT[Versioned Lessons / Questions / Scenario JSON]
    APP --> STORAGE[(IndexedDB / Local export)]
    APP --> REPORT[Replay / Results / Skill Assessment]
    REPORT --> STORAGE
```

## Source layout to implement (phase-by-phase)
```text
src/
  app/                 # Router, composition and state adapters
  core/
    types/             # PriceTicks/CashMinor/Order/Fill/Event types
    domain/            # Runtime unit constructors, checked arithmetic, order validation (ADR-0008)
    orderbook/         # Pure matching, cancellation and FIFO queue
    engine/            # Deterministic queue, seeded PRNG, virtual time
    agents/            # Bots, no cross-boundary hidden info
    market/            # Seeded fair value, volatility regimes, news shocks (private by default)
    risk/              # Pre-trade risk checks and derived reservations (TASK-1.7)
    sim/               # Run orchestrator implementing EngineApi, canonical JSON + SHA-256 digests (TASK-1.8)
    portfolio/         # Cash, inventory, mark-to-market, fees
    metrics/           # Drawdown, fill ratio, markouts
    policies/          # Risk/quote validation
  content/
    lessons/           # Versioned lesson schemas and local data
    scenarios/         # 10 data-driven scenario definitions
    questions/         # 60+ verified objective questions
  features/
    play/              # Market terminal and controllers
    learn/             # Lesson renderer and progress
    exams/             # Grading and test UI
    replay/            # Timeline player and diagnostics
    challenge/         # UTC daily challenge and share codes
    stats/             # My progress / personal bests
  shared/
    ui/                # Accessible common components
    i18n/              # English copy and glossary
    storage/           # Browser persistence adapter
    validation/        # Bounded schema parsing
  styles/              # Tokens / globals
public/                 # Static assets
src/__tests__/          # Tests in modules or suite
content/                # Contributor-facing authored schemas
```

## Architectural rules
1. **Core is pure.** It accepts typed config plus actions, produces state/events. It must compile and test in Node with no React, DOM, browser globals, network or storage imports. Use virtual clock, not `setTimeout`/`Date.now` for market transitions.
2. **Numerics are exact where financial.** Price integer ticks (e.g. tick=1 cent), quantity integer units, cash integer minor currency units. In v1 choose fixed-lot synthetic asset; avoid dangerous products of integers beyond `Number.MAX_SAFE_INTEGER` (validate and reject) or migrate to BigInt with serialization plan. Convert to formatted dollars only at view boundary.
3. **Order book.** Best price then FIFO among resting orders. Aggressive limit orders match to completion/cap, remainder rests. Market order unfilled residual cancels. Trade price follows resting maker order; maker/taker fees explicit. Partial fills, duplicate IDs, invalid cancellations and self-trade policy defined in tests.
4. **Reproducibility.** Versioned scenario+engine, seeded PRNG with substreams, event IDs/timestamps and ordered player actions. No UI frames affecting logic. Store normalized action log; replay may reconstruct by running engine from seed. Same inputs -> same output. Define deterministic behavior of floating calculation for *non-cash* indicators too if used in score.
5. **Fairness and hidden state.** Synthetic fair value and exogenous arrivals can be generated before play. Uninformed agents see only their allowed information. Player can change endogenous fills/book; clarify counterfactual comparisons use shared exogenous tape, not guaranteed exact market equivalence.
6. **Core public interface (finalized in TASK-0.3, [ADR-0007](./DECISIONS/ADR-0007.md)):** `EngineApi` in `src/core/types/engine-api.ts` — `createRun(scenario, seed)`, `submitAction(state, action): Transition`, `advance(state, maxEvents): Transition`, `finish(state): RunResult`, `getPlayerView(state): PublicRunView`. The UI talks only to `GameAdapter` (`src/app/adapter.ts`). The adapter also holds delayed player commands for scenarios with simulated latency (TASK-4.5.2) and exposes them as `pending`, `delivered` and `dropped` in its snapshot; the engine stays unaware of the delay.
7. **Persistence.** IndexedDB stores versioned run manifests, player actions, optional snapshots, progress. `localStorage` for tiny preferences if needed. Validate all imports; support migrations/export/delete; gracefully degrade if storage denied.
8. **Content as data.** Versioned schemas for lessons/scenarios/questions with build-time validation; no JS from community scenario files.
9. **UI.** React app consumes immutable public views/snapshots via adapter. Charts/timers are not authoritative, and reveal-only data is separated by DTO. Use hash routing for GitHub Pages repo subpaths.
10. **Deployment.** Vite static build `dist/`, GitHub Actions Pages artifact, documented `base='/REPO/'` or configurable root. No production runtime and no account-related service.

## Accepted baseline dependencies (confirm versions when implementing)
Runtime: React, React DOM, hash-based routing (a small in-repo router, `src/app/router.ts`, equivalent to a HashRouter without the dependency; chosen in TASK-0.6), optional Zod for schema validation. Tooling: Vite, TypeScript, Vitest, Testing Library, Playwright, ESLint, Prettier. Avoid a large charting/game engine library until task evaluation demonstrates need. Lockfile must pin exact resolved versions; do not hardcode unspecified "latest" in docs.

## Edge cases
- Order submitted after pause/finish rejected.
- Simultaneous quotes cannot exceed realistic worst-case fill exposure when no borrowing allowed.
- Market crosses with multiple price levels, cancels partial remainder, checks order ownership and clamping.
- During replays, stored actions must be normalized and ordered; replayer rejects mismatched version rather than silently changing results.
- Data from hidden informed agents never appears in public view before finishing (debrief can reveal it).
- Historic benchmarks must use documented fair tape and identical fees while allowing player-dependent matching differences.

## Future evolution (not in v1)
Optional strategy DSL, multiplayer and trusted leaderboard require a new ADR/security threat model and often an authoritative backend. Never smuggle these dependencies into phase 0–9.

## Advanced English Edition integration points

- The engine contract and the integer reservation model are specified in [ENGINE_FORMAL_SPEC.md](./ENGINE_FORMAL_SPEC.md).
- Run manifests and import bounds are specified in [REPLAY_PROTOCOL.md](./REPLAY_PROTOCOL.md).
- Structured sample schemas and independent fixtures are in `specs/schemas/` and `examples/fixtures/`.
- Claude Code project skills live in `.claude/skills/`; they coordinate work but do not replace automated tests.
- Phase 10–12 extensions are post-v1 proposals only. The v1 release must remain English-only and static-hostable.
