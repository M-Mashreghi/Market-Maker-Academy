# Formal simulation engine specification

This document controls **financial behavior and determinism**. The UI may simplify the presentation but cannot substitute fake executions for engine results.

## 1. Deterministic transition model
The core is a pure transformation: `(state, command) -> {state, emittedEvents, rejection?}`. Every valid game starts from a versioned scenario and explicit seed, uses a virtual time queue, and records every player command in deterministic sequence order. The UI submits commands; it never mutates holdings, order-book depth or final scores directly.

Required pure interfaces (illustrative names, finalize in TASK-0.3):
```ts
createRun(scenario: ScenarioDefinition, seed: string): RunState;
submitAction(state: RunState, action: PlayerAction): Transition;
advance(state: RunState, maxEvents: number): Transition;
finish(state: RunState): Result;
getPlayerView(state: RunState): PublicRunView;
```
Time ordering is `(virtualTimestamp, priorityClass, monotonicSequence)`. A stable tie break is mandatory. No wall-clock, `Math.random()`, browser storage, or network in this module. Build a named, versioned integer PRNG algorithm with stable test vectors; seed normalization is part of the schema.

## 2. Money and quantity units
- All prices use signed integer `PriceTicks` only after validation; exposed nonnegative in this asset model.
- The synthetic asset uses a scenario-fixed `tickValueMinor` (e.g. 1 USD cent per tick); one unit of quantity is one share/contract with no fractional size in v1.
- All cash entries use integer `CashMinor` and include trading fees. Conversions must detect overflow before multiplication and reject unsafe calculations rather than rounding.
- Midprice, fair value and chart indicators may be derived from validated integer prices; they are not cash ledger entries.
- Define maker/taker fee schedule in minor currency units or integer basis points with an explicit rounding rule. Avoid floating point money. Gross cash changes only on fills and explicit fee events.

## 3. Limit-order-book matching
- Price priority then FIFO within a price level. Buy crosses if limit >= best ask; sell crosses if limit <= best bid.
- Execute against the resting order's price, not the incoming price. Update both sides atomically and emit a linked immutable fill event with maker and taker IDs.
- Partial fill can leave the incoming limit remainder resting at original price and priority; unfilled market-order remainder expires, never rests.
- Cancel only an existing active order belonging to the invoking actor. Duplicate active order IDs, negative quantity, zero size, invalid tick, invalid status transitions and self-trades (by stated policy) must reject without financial mutation.
- Matching engine must preserve nonnegative quantities and book sorting. A canceled order cannot fill later. Multiple orders at the same level cannot jump FIFO queue.

## 4. Accounting: hand-verified fixture
Initial cash `$10,000.00`; inventory 0; buy 2 at `$100.00`; sell 1 at `$101.00`; final mark `$99.00`; zero fees. Ending cash `$9,901.00` (990100 minor units), inventory 1, equity `$10,000.00`, total P&L `$0.00`. Formula: `equity_minor = cash_minor + quantity * mark_price_ticks * tick_value_minor`; `pnl_minor = equity_minor - initial_equity_minor`. Marking uses publicly specified valuation rules for each scenario. Fees reduce cash and P&L. Cash and inventory obey fill conservation.

## 5. Risk and reservation policy
Decide in TASK-1.7: **no leverage, no short position by default** (unless an explicit scenario sets them). Worst-case simultaneously executable resting bid orders must be covered by free buying power; sell orders must be covered by available inventory, taking reserved sell quantity into account. A dedicated starter scenario may grant initial inventory so the player can quote both sides.

Reject risk-violating actions before mutating the order book, and expose structured, localized-safe English reason codes. Explain inventory reservation, active orders and canceled reservations separately. Risk policy must stay consistent when actions are reordered, and when partially filled orders are canceled.

## 6. Agents, exogenous tape and endogenous effects
Each actor observes only its scoped public/private view. Scenario may pre-generate exogenous events from a seed, but player quotes change which orders execute and can alter endogenous depth. A competitor maker submits explicit orders. An informed trader may receive a delayed/private signal, never revealed to the player prior to authorized reveal.

Suggested model: seeded mean-reverting/step fair value, configurable volatility regime, event-based noise orders, probabilistic marketable order arrivals and shocks. Models are stylized. **Do not imply historical calibration or predictiveness.**

## 7. Run lifecycle, outputs and validation
State machine `created -> ready -> running <-> paused -> finished` with explicit rejected/corrupted import outcomes. Only running states accept trading commands. Pausing the animation must not silently advance virtual time. Final results include manifest, seed, scenario+engine versions, action log, event hash, fees, holdings, cash, equity, P&L, risk metrics, and reference bot policy.

Fidelity expectations: three entry modes (calm, storm, informed), ten authored scenarios, FIFO depth, timed commands, quote replacement, cancel, partial fills, active reservation and explicit end-of-run liquidation/marking assumptions.

## 8. Mandatory independent tests
- Same seed + version + ordered actions => byte-identical canonical event streams and final result hash.
- Different UI frame rates and replay speeds => same trade/portfolio results.
- Accounting and FIFO examples in `examples/fixtures/` pass.
- Rejected actions do not affect holdings or book; no hidden data in `PublicRunView`.
- Worst-case two-sided order reservations, multi-level sweeps, cancel-after-partial-fill, no counterpart liquidity, boundary numeric overflow, duplicate IDs and same-timestamp tie cases.
- Property-based randomized action traces preserve core invariants; PRNG seeds for any failure are printed for reproduction.

## 9. Scientific honesty
The published list of model assumptions and known limitations is [ENGINE_ASSUMPTIONS.md](./ENGINE_ASSUMPTIONS.md).

The project is a **teaching sandbox**. Explain simplifications: synthetic price processes, order arrival assumptions, simplified latency, single instrument, no real exchange routing, no market impact calibration, and local-only scores. No strategy promises profits in real markets.

**Simplified latency (TASK-4.5.2).** A scenario may set `latencyMs` (100 to 5,000). The game adapter, outside `src/core`, then holds every player command for exactly that much virtual time and hands it to `submitAction` in the order sent; nothing else in the market is delayed. The engine therefore sees and records each command at its arrival time, so the action log, digests and replays need no new fields, and the delay itself is deterministic. A command that would arrive after the session ends is dropped and listed as such. The model leaves out variable delays, message loss, reordering and exchange-side processing.

## Implemented determinism primitives (TASK-1.2)

- **PRNG `mma-sfc32-v1`** (`src/core/engine/prng.ts`): seed = 1..256 Unicode code points, no lone surrogates. State word `i` (0..3) = 32-bit FNV-1a of the UTF-8 bytes of `"mma-sfc32-v1#" + i + ":" + seed`; then 12 discarded sfc32 outputs. Substream `name` uses seed text `seed + "/" + name`. State is an immutable value. Bounded integers use rejection sampling (`limit = 2^32 - 2^32 mod bound`), so draws are unbiased and the number of raw outputs consumed is deterministic. No floating-point draws exist yet.
- **Pinned vectors** in `src/core/engine/prng-vectors.json` (3 seeds x 20 outputs, 2 substreams, 2 bounded sequences) are reproduced by the TypeScript engine and by the independent Python reference `scripts/reference/prng_reference.py`. Any change needs a new algorithm id and an engine version bump.
- **Virtual clock** (`clock.ts`): integer milliseconds; `advanceTo` never moves backwards (`CLOCK_REGRESSION`); `issueSeq` is gap-free from 0.
- **Event queue** (`eventQueue.ts`): ordered by `(at, priorityClass 0..15, seq)`, with `seq` issued at scheduling time; `drainUntil(t)` returns every event with `at <= t`. Tests prove draining in 1 ms, 16 ms, 33 ms or one 5 s step yields the identical event vector, i.e. order is independent of UI frame rate.

## Implemented order book (TASK-1.3)

`src/core/orderbook/book.ts` implements section 3 as pure functions over a frozen `OrderBook` (`submitOrder`, `cancelOrder`, `findOrder`, `bestBid`, `bestAsk`, `depth`, `checkBookInvariants`).

- **Self-trade policy: reject incoming.** If an incoming order would execute against a resting order of the same actor before it is filled, the whole incoming order is rejected with `SELF_TRADE` and the book is unchanged. Resting orders of the same actor that the order would not reach do not matter.
- **Duplicate ids:** an id that is currently resting is rejected with `DUPLICATE_ORDER_ID`. Uniqueness across the whole run (including filled or canceled ids) is enforced by the orchestrator (TASK-1.8).
- **Cancel:** only the owner (`NOT_ORDER_OWNER`); unknown, filled, expired or already-canceled ids are `UNKNOWN_ORDER`. Canceling a partially filled order cancels the remainder.
- **Outputs:** `Execution` records (maker/taker ids and actors, aggressor side, resting price, quantity, maker remaining). Fees and cash are applied by the ledger (TASK-1.4).
- **Public depth** aggregates price, size and order count only; it never exposes order ids or actors.
- **Invariants** (checked after every operation in tests, including a 2,000-action seeded random trace): levels strictly sorted, no empty levels, 0 < remaining <= quantity, FIFO by arrival sequence, no duplicate resting ids, never crossed. Quantity conservation: submitted = resting + canceled + expired + 2 x executed.

## Implemented ledger (TASK-1.4)

`src/core/portfolio/ledger.ts` implements sections 2 and 4.

- **Only fills move money.** `applyFill` moves notional cash buyer -> seller, inventory seller -> buyer, and each side's fee to the venue fee sink (`FEE_SINK_ACTOR_ID = "venue"`, not a tradable account). Buyer cash delta = -(notional + fee); seller cash delta = notional - fee.
- **Fees:** maker and taker rates in integer basis points; `fee = floor(n/10000)*bps + ceil((n mod 10000)*bps/10000)` = ceiling of `n*bps/10000` toward the payer, with no intermediate overflow. `fillFromExecution` turns a book `Execution` into a `Fill` with both fees.
- **Integrity:** a fill id applies once (`DUPLICATE_FILL`); unknown actors (`UNKNOWN_ACCOUNT`), self-fills (`SELF_TRADE`), negative fees and any overflow reject with no mutation. A journal records each side's cash, position and fee delta; `reconcile` recomputes every balance from initial state + journal and checks cash conservation (accounts + fee sink), inventory conservation and lot totals.
- **Valuation:** `equity = cash + position * mark * tickValue`; `pnl = equity - initialEquity`, where initial equity is captured at account opening at the initial public mark. Realized and unrealized P&L use FIFO lots at integer prices (initial inventory is a lot at the opening mark), so `pnl = realized + unrealized - fees` holds exactly; tests check it after every random trace.
- Both accounting golden fixtures reproduce through the real ledger.

## Implemented fair value, volatility and news (TASK-1.5)

`src/core/market/fairValue.ts`. Stylized and synthetic; no calibration or predictive claim.

- **Step rule** (integers, every `stepIntervalMs`): `pull = trunc((anchor - value) * meanReversionPerMille / 1000)`; `noise` uniform in `[-vol, +vol]` from the active volatility regime; `drift = sign(driftPerMille)` with probability `|driftPerMille|/1000`; `value = clamp(value + pull + noise + drift, minTicks, maxTicks)`.
- **Regimes:** `{fromMs, volatilityTicks}` list starting at 0, strictly increasing.
- **Shocks:** `{id, atMs, deltaTicks, headline, visibility}` applied exactly at `atMs`; the news event carries `publicImpactTicks` (= `deltaTicks`) for public shocks and null for private ones (before a step at the same time is impossible: shocks strictly before a step apply first, shocks at a step time apply after it). The anchor moves with the shock so reversion does not undo news. Each shock emits a `news` event (public or private) and a private `fair_value_update`. `shockDiagnostics` reports value before, after and over a window.
- **Exogenous:** the path is generated up front from the PRNG substream `fair-value`; player actions cannot change it.
- **Information boundary:** every fair-value event is private; `publicMarketEvents` keeps only public events. The observable price is derived from the public book (`observableMidHalfTicks = bestBid + bestAsk`, an integer in half-ticks).
- **Validation:** `validateFairValueConfig` returns every problem (non-finite, fractional, out-of-range, inconsistent bounds, unordered regimes, duplicate or out-of-run shocks, more than 100,000 steps). `fairValueConfigFromScenario` maps a v1 scenario's `eventModel` (bounds +/-50% of the initial mid, 1 s steps, reversion 20 per mille for `calm`); optional `eventModel.regimes` (TASK-4.6) become the volatility regimes, otherwise one regime with `volatilityTicks` covers the run. The engine refuses regimes whose first entry is not `{fromMs: 0, volatilityTicks}` or that fall outside the run.

## Implemented risk rules (TASK-1.7)

`src/core/risk/risk.ts` implements section 5. All checks are pure and run before the book, so rejected actions never mutate state.

- **Default policy:** no leverage; no short position unless the scenario sets `shortAllowed`; `maxAbsInventory` from the scenario.
- **Reservations** are derived from the actor's resting orders (`exposureOf`), never stored separately: each resting bid reserves `remaining * limit * tickValue` plus the fee at the higher of the maker/taker rates (rounded up); resting asks reserve their remaining size.
- **Order check** (`checkOrderRisk`), in this fixed order: (1) position limit: `position + resting buys + new buy <= maxAbsInventory`, or with shorts `position - resting sells - new sell >= -maxAbsInventory` (`POSITION_LIMIT`); (2) buys: worst-case cost `<= cash - reserved cash` (`INSUFFICIENT_CASH`); a market buy's worst case walks other actors' current asks with per-fill taker fees; (3) sells without shorts: `position - resting sells >= new sell` (`INSUFFICIENT_INVENTORY`).
- **Quotes** (`checkQuoteRisk`): bid must be strictly below ask (`CROSSED_QUOTE`); both sides are assumed to fill at once and each must be covered on its own.
- **Session end:** every resting order of the actor is canceled (reservations released). No liquidation trades are invented; remaining inventory is valued at the scenario's final public mark by the ledger.
- Shorting with `shortAllowed` has no margin model in v1 beyond the position limit; a scenario that enables shorts must state that.

## Implemented agents (TASK-1.6)

`src/core/agents/`. Agents are data (`AgentSpec`) plus a pure `decide(spec, observation, rng)`; they never touch engine state.

- **Observation** (`observeFor`) is the only view an agent gets: public depth (10 levels), last trade, public reference price, its own position and starting inventory, free cash and resting orders. From a public headline's timestamp on, the reference price and any last trade whose resting quote is older are shifted by the headline's `publicImpactTicks`, and older quotes are marked not fresh ([ADR-0010](./DECISIONS/ADR-0010.md), engine 0.3.0). There is no fair-value field. Only `informed_trader` receives `signal`, filled with the exogenous fair value as of `now - signalDelayMs` (never a future value; null before enough time has passed).
- **Types and default parameters** (stylized): `noise_taker` (market orders, random side, size 1-3, trades on 80% of wake-ups, only within a drawn tolerance of 1-16 ticks from the public anchor; all takers together arrive at the scenario `activityPerMinute`); `uninformed_maker` (cancels and requotes +/-4 ticks around the public mid with a +/-1 tick jitter, ignoring quotes over 25 ticks from the anchor, size 1-5); `inventory_maker` (+/-3 ticks, skews 1 tick per unit of deviation from its starting inventory, at most 8, and ignores its own orders when centering, size 1-4); `informed_trader` (2 s signal delay, buys at market when the signal is >= 3 ticks above the best ask, sells when >= 3 below the best bid, size 1-3 and never more than the depth that has the edge). Defaults since engine 0.2.0: [ADR-0009](./DECISIONS/ADR-0009.md). At most 6 intents per wake-up.
- **Determinism:** wake times are exogenous and pre-generated from `agent/<id>/wake` (gaps uniform in [mean/2, 3*mean/2]); decisions use `agent/<id>/decide`. Ties at the same time run in agent-list order.
- **Same paths as the player:** intents carry no ids; the orchestrator assigns ids and sends them through validation, risk, the book and the ledger. Agent order and fill events are logged with **private** visibility, so the play UI sees only aggregated depth and the last trade price; they can be shown after the run only if the scenario's reveal policy allows.

## Implemented orchestrator (TASK-1.8)

`src/core/sim/run.ts` implements `EngineApi` (`createEngine(options)`, default instance `engine`). Pure TypeScript with no browser, React, storage, timers or wall clock.

- **Lifecycle:** `createRun` validates the scenario and seed and returns a `ready` run (setup). `start` moves to `running` and emits `run_started`; `pause` / `resume` toggle `paused` without moving time; reaching the session-end tape item (or `finish`) ends the run. `error` is terminal (see ADR-0008 addendum). Trading and advancing outside `running` return `RUN_NOT_RUNNING` with the same state object.
- **Exogenous tape** (built once from the seed): fair-value and news events (priority 1), agent wake-ups (priority 5, agent-list order on ties) and the session end at `durationVirtualSec` (priority 15), ordered by `(time, priority, order)`. Player actions never change it; a cursor records progress. `advance(n)` runs exactly `n` items (1..10000); `advanceUntil(t)` runs every item at or before `t` and then sets the clock to `t`.
- **Endogenous effects:** every order, player or agent, goes through validation, run-wide unique id check, risk check (TASK-1.7; agents use a no-short policy with large limits), matching, then fill accounting on a trial ledger. Any rejection, including a numeric overflow while accounting fills, leaves book and ledger untouched and emits only `order_rejected`. Agent order ids are `<agentId>:<n>`, skipping any id already used.
- **Events:** one global gap-free sequence. Visibility: `run_started`, `run_finished` and public news are public; the player's order, cancel, rejection and fill events are visible to the player; fair value, private news and agent-only activity are private.
- **Player projection:** `getPlayerView` and transition events drop private events, renumber sequences over visible events (no gaps that reveal hidden activity), renumber the player's fill ids (`fill-<n>`) and anonymize the counterparty actor and order id as `market`. The view has no field for fair value or signals.
- **Authorized reveal (TASK-4.3):** `revealRun(state)` returns the hidden fair value path, private headlines and, for each player fill (numbered as in the view), the counterparty's agent type and the fair value in force. It answers `REVEAL_NOT_ALLOWED` unless the run is `finished` and the scenario's `revealPolicy` is `reveal_private_after_finish`. The UI reaches it only through `GameAdapter.reveal()`, after the round ends.
- **Session end:** the final mark is the midpoint of the other traders' best prices (rounded down; the player's own orders never count), else the last trade, else the initial mid, taken before every actor's resting orders are canceled. No liquidation trades. An early `finish` ends the session at the current virtual time; `finish` never changes the stored state; `end` (TASK-2.5) is the state-changing form, allowed from `running` or `paused`, and gives the same result and digests as `finish` at that moment.
- **Result and digests:** `RunResult` includes the action log (each player command with its virtual time and tape cursor, rejected ones included), `initialStateDigest` (engine version, scenario, seed, fees, shocks), `finalEventDigest` (all events, private included) and `finalResultDigest` (the result without its own digest), each SHA-256 of canonical JSON (sorted keys, integers only in practice). `finish` also reconciles the ledger and throws if it does not balance.
- **Invariant probe:** after every committed step the engine runs a probe (default: order-book invariants); a reported problem moves the run to `error`.

## Implemented reservations and reconciliation (TASK-1.10)

- **Per-order worst case** (`orderReservations` in `src/core/risk/risk.ts`): each resting buy reserves `remaining x limit x tickValue` plus the fee on that notional at the higher of the maker and taker rates, rounded up; each resting sell reserves `remaining` units of inventory. An actor's exposure (`exposureOf`) is exactly the sum over its resting orders. Reservations are recomputed from the book, never stored, so they cover only the open remainder of a partially filled order and disappear with a cancel or a full fill.
- **No double reservation:** there is no amend command; an amend is a cancel followed by a new order at the same virtual time. The cancel releases the old reservation before the new order is checked, so a replacement that fits only after the cancel is rejected before it and accepted after it, and repeated cancel/replace cycles never accumulate reservations. A fill of a resting order moves exactly the filled part from reserved to spent: with zero fees, free cash (cash minus reserved cash) and free inventory (position minus reserved sells) are unchanged by a fill.
- **Fee reservations and the fee path:** fees are basis points of notional, rounded up toward the payer, and paid to the venue fee sink. The part of an incoming order that matches at once is the taker and pays the taker rate at the resting price; a resting order is always the maker and pays the maker rate. A limit buy is checked and reserved at its limit price with the fee at the higher of the two rates, which covers both paths; a market buy is checked at the worst-case cost of walking the other actors' asks with a taker fee per fill. Sells pay their fee out of the proceeds (a fee never exceeds the notional), so they need no cash reservation. When a resting bid fills at the lower maker rate, the unused part of its fee reservation is released, so free cash can only rise, never fall below what was reserved.
- **Risk rejection codes and UI-safe messages:** pre-trade risk produces `POSITION_LIMIT`, `INSUFFICIENT_CASH`, `INSUFFICIENT_INVENTORY`, `CROSSED_QUOTE` and `NUMERIC_OVERFLOW` (`RISK_REJECTION_CODES`), always with the catalog message from `DOMAIN_ERROR_MESSAGES`. `explainRejection` (`src/core/sim/explain.ts`) adds the player's own numbers, built only from `PublicRunView` and the scenario's public limits, and keeps three things apart: free cash versus cash reserved by open buys, free inventory versus units reserved by open sells, and position headroom counting open orders. It can never mention hidden market data or other actors.
- **Reserve/release accounting invariants** (`checkRunInvariants`, run after every step by `strictInvariantProbe`): open orders are rebuilt from the event log alone (accepted opens, fills reduce both sides, cancel and expiry close) and must match the book order for order, size and price (`OPEN_ORDERS_MISMATCH`); for every actor, reserved cash never exceeds cash, reserved inventory never exceeds position without shorts, and position plus open buys (or minus open sells with shorts) stays within the limit (`RESERVATION_COVERAGE`).
- **Adversarial traces** (`src/core/sim/adversarial.test.ts`): 36 seeded traces across the calm, fee and short-selling variants with tight cash. At each decision instant the player issues a burst of orders sized exactly to free cash (fees included) or free inventory and then one unit more, two-sided quotes at the boundary, cancel/replace bursts at one instant, marketable limits and market orders at the limits, cancels of closed or unknown orders and reused ids. Every step runs the strict probe; free cash and (without shorts) free inventory never go negative and open orders never push the position past its limit.
