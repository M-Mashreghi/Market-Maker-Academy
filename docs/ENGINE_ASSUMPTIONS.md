# Engine assumptions and known limitations

This page states what the simulated market does and does not model, for engine version `0.1.0` (`src/core/sim/run.ts`, `ENGINE_VERSION`). It is written for players, teachers and contributors. The formal rules are in [ENGINE_FORMAL_SPEC.md](./ENGINE_FORMAL_SPEC.md); the agent catalog is in [AGENT_AND_MARKET_MODELS.md](./AGENT_AND_MARKET_MODELS.md).

**This is a teaching sandbox.** The market is synthetic. Nothing here is calibrated to a real exchange or asset, and nothing in it predicts real prices or profits.

## What the engine assumes

### Instrument and money
- One synthetic instrument per run. Prices are whole ticks; one tick is worth `tickValueMinor` cash minor units (for example 1 cent). Sizes are whole units.
- All cash is integer minor units. Any calculation that would leave the safe integer range, or exceed 100,000,000,000,000 minor units, is rejected before anything changes (`NUMERIC_OVERFLOW`). Nothing is rounded silently.
- Fees are basis points of notional, rounded up toward the payer, paid to a venue fee sink. Scenario files (schema v1) have no fee field yet, so fees are zero unless the engine is created with a fee schedule.

### Trading rules
- Price-time priority. Trades happen at the resting order's price. Market orders never rest; any unfilled part expires.
- Market orders have **no price protection**: a market order walks the book as far as needed. In thin books, agents' market orders can trade far from the mid (a test run has seen a noise trader's market sell fill a bid about 10% below the initial mid).
- Self-trade policy: an incoming order that would trade with its owner's resting order is rejected whole.
- No leverage. Buys must be covered by free cash at their limit price plus the worst-case fee; sells must be covered by free inventory unless the scenario allows shorts. Shorts, where allowed, have only a position limit; there is no margin model.
- Order ids are unique for the whole run. A canceled or filled id cannot be reused.

### Time, latency and ordering
- Time is virtual milliseconds and moves only when the run is advanced. Pausing stops time; the speed at which the screen asks for updates never changes results.
- Orders take effect instantly at the current virtual time. There is no latency, queueing delay or network model.
- Exogenous events (fair-value steps, news, agent wake-ups, the session end) are generated once from the seed. At equal times the order is: market events, then agent wake-ups in agent-list order, then the session end. Player commands act between these items, at the position where the player issued them.

### Price process and agents
- Fair value is an integer random walk with optional mean reversion, volatility regimes and authored news shocks. Shocks move the long-run anchor. Fair value is never shown to the player.
- Agents are stylized: noise takers trade at random times and sizes; two market-maker types quote around the visible mid (one skews against its inventory); the informed trader sees fair value 2 seconds late and trades only on a clear edge. Agent parameters are teaching defaults, not estimates.
- Agents start with 1,000 units and cash worth 2,000 units at the initial mid; they cannot short. They use the same validation, risk, matching and accounting paths as the player.
- The player's own orders do not change the exogenous tape, but they do change which orders trade (endogenous effects). Two runs with the same seed and different player actions can therefore differ in agent fills and prices.

### Session end and valuation
- At the end, the final mark is taken first: the book mid rounded down to a whole tick, else the last trade price, else the initial mid. Then every resting order is canceled. No liquidation trades are invented; remaining inventory is valued at the mark.
- P&L is equity minus initial equity, both measured in cash plus inventory at a mark. Fees are included.

### Information boundary
- The player view drops private events (fair value, private news, agent-only activity), renumbers event sequences so gaps cannot hint at hidden activity, and shows counterparties as `market`.
- Aggregated depth, the last trade price and public news are public.

### Determinism and replay
- Same scenario, engine version, seed, engine options and action log give byte-identical events and results. Each run produces three SHA-256 digests over canonical JSON.
- Digests detect corruption and prove two local runs are equal. They are **not** tamper-proof proof of a score, because the client computes them.

## How this is verified
All of the following run in `npm run test` (Vitest) and, for the browser case, `npm run test:e2e` (Playwright). No CI pipeline exists yet; [TASK-9.1](./tasks/TASK-9.1.md) adds one that runs these commands.

| Check | Where |
|---|---|
| 100 seeded replay cases (three scenario variants, random scripts and cadences, invalid commands, early finishes) reproduce pinned digests live and from their action logs, in Node and in Chromium | `src/test/replay-golden.test.ts`, `e2e/replay-golden.spec.ts` |
| 200 random order-book traces match a naive reference book step by step and conserve quantity | `src/core/orderbook/book.property.test.ts` |
| Double-entry conservation per fill (cash, fee and inventory legs net to zero with the fee sink), ledger rebuilt from events, no negative cash, no unauthorized shorts, position limit, gap-free event log | `src/core/sim/invariants.ts`, `invariants.test.ts` |
| Malformed commands, overflow and cancellation edge cases reject without mutation and replay identically | `src/core/sim/edge-cases.test.ts` |
| Every invariant failure carries a code and a message (`BOOK_STRUCTURE`, `LEDGER_RECONCILE`, `EVENT_SEQUENCE`, `FILL_DOUBLE_ENTRY`, `FILL_EVENT_MISMATCH`, `REBUILD_MISMATCH`, `NEGATIVE_CASH`, `SHORT_POSITION`, `POSITION_LIMIT`, `OPEN_ORDERS_MISMATCH`, `RESERVATION_COVERAGE`) | `checkRunInvariants` |
| Reservations: per-order worst case, cancel/replace and partial fills without double reservation, fee boundaries, 36 adversarial traces | `src/core/risk/reservations.test.ts`, `src/core/sim/{reservations,fees,adversarial}.test.ts` |

## Known limitations (engine 0.1.0)
- The app plays whole sessions through the game adapter (TASK-2.7), but shows no post-run reveal of private events yet.
- **The `inventory_maker` agent is not usable in a playable scenario yet.** It skews its quote by its whole position (which starts positive) around the public midpoint, and that midpoint is set by its own quotes, so the skew compounds at every requote and the price falls to a few ticks in every seed tried (30 of 30, found 2026-12-16). Cash, FIFO and replay stay correct; only the price path is unrealistic. The Informed Traders mode dropped it (S04 version 2). Fixing the agent changes golden replay digests and needs an engine version bump; do it before any Phase 4 scenario uses a competing maker (TASK-4.5).
- **Noise takers accept any price.** They send market orders with no price limit, so when the other makers' side of the book is empty or used up, a player quote thousands of ticks away still fills. Measured on 40 seeds per mode (2026-12-16, size 2, requoted every 10 seconds, profit against doing nothing): in Classic, quoting 2 ticks from the midpoint earns a median of 0.55, quoting 5,000 ticks away earns 399.30; the other modes behave alike. The debrief flags fills 100 ticks or more from the public price as a simulation gap, but the incentive remains until takers get a price limit. That engine change alters golden replay digests and needs an engine version bump; do it together with the `inventory_maker` fix, before any scoring (Phase 3) or daily challenge relies on P&L.
- No atomic two-sided quote command in the player API; a quote is two limit orders checked one after the other against the same exposure (equivalent for the budget). An atomic command needs a run-manifest schema v2.
- No post-finish reveal of private data, even when a scenario's reveal policy allows it.
- Scenario schema v1 cannot express fees, shocks, volatility regimes or agent parameters; these come from engine options or defaults.
- Agent capital and parameters are fixed defaults, not scenario data.
- No latency, market impact model, multiple instruments, auctions, halts or order types beyond limit and market.
- The engine's default per-step check covers order-book structure only. The full invariant set (ledger, double entry, open orders rebuilt from events, reservation coverage) runs in tests through `strictInvariantProbe`, and `finish` reconciles the ledger.
- Scores and rankings do not exist yet; when they do, client-computed results stay local and unverified.
