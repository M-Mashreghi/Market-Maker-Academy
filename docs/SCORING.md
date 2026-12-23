# Metrics and scoring principles

## Core accounting
Let `cash_t` include all executed trades and fees, `inventory_t` be signed units and `mark_t` be the declared reference price in integer ticks:

`equity_t = cash_t + inventory_t × mark_t × tickValue` (all operations exactly represented in minor units)

`net_pnl_t = equity_t − equity_0`

- Fees are charged exactly once on fills. If fees are paid to a modeled sink, document resulting non-conservation across participant cash accounts.
- For round close, define whether remaining inventory is marked or forcibly liquidated; report both if relevant, never silently force-set to zero.
- Cash and equity display in dollars may use formatted decimals, but internal balance never depends on rounded view values.

## Supporting metrics
- **Max drawdown:** max peak-to-trough equity decline over snapshots, with clearly stated absolute or percentage units.
- **Fill ratio:** executed order quantity / submitted eligible order quantity, choose consistent population and exclude or include canceled quantities explicitly in methodology.
- **Quote availability:** virtual time with valid active two-sided quote / eligible simulation time.
- **Inventory risk:** max absolute position, average absolute exposure or time-weighted inventory.
- **Post-fill markout:** signed reference price change after fixed virtual time horizon, measured per fill; report unavailable at horizon edge.
- **Adverse selection:** avoid overstating inference; negative markouts are a proxy, not proof of informed counterparties.

## Implemented measures (TASK-6.2)
`src/features/analytics/metrics.ts` computes, from the player's own fills and orders and the public price path only:
- **Equity curve and largest fall:** equity at each point is cash plus position times the public mark; the largest fall is the biggest drop from an earlier high, in money, with its times and, when the high is above zero, as a share of it.
- **Inventory path:** largest absolute position, largest change from the starting units, and the time-weighted average distance from the starting units.
- **Fill ratio:** units filled divided by units in **accepted** orders; cancelled and expired units stay in the denominator, refused orders are counted separately and are not in it.
- **Markouts:** at 1, 5, 10 and 30 seconds of virtual time after each fill, the public mark against the fill price, signed in the player's favor, per fill and weighted by quantity in money; fills closer to the end than a horizon are counted as "too late", not as zero.
- **Realized and mark-to-market:** first-in, first-out lots (starting units are one lot at the starting mid), all exact integers; realized plus open units at the final mark minus fees equals the run's profit or loss exactly.
- **Missing data:** a measure that cannot be computed (no accepted orders, no fills, one price point, a zero-length session) is reported as unavailable with the reason, never as zero. Golden values are hand-calculated in `src/features/analytics/fixtures/metrics-golden.json`.

## Score principles
No universal arbitrary P&L-to-100 mapping. Each scenario defines explicit objectives, weights and minimum safety constraints, tuned against documented reference bots and seed fixtures. Suggested high-level dimensions (weights per scenario):
- pricing quality and quote competitiveness;
- liquidity/time-in-market;
- risk compliance and exposure;
- economic result compared with a baseline under the shared exogenous tape.

Never award higher overall mastery to a recklessly risky strategy solely because of a lucky realized profit. Document hard caps/penalties for invalid actions as scenario rules. Capture scoring method/version in every RunResult.

## Fairness warning
When a player changes quoted prices, subsequent order-book state and fills can change. Seeded exogenous arrivals are held fixed for comparability, but outcomes are not a scientifically validated counterfactual of a real exchange. Show this limitation in analytics documentation.
