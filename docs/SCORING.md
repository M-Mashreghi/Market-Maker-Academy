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

## Score principles
No universal arbitrary P&L-to-100 mapping. Each scenario defines explicit objectives, weights and minimum safety constraints, tuned against documented reference bots and seed fixtures. Suggested high-level dimensions (weights per scenario):
- pricing quality and quote competitiveness;
- liquidity/time-in-market;
- risk compliance and exposure;
- economic result compared with a baseline under the shared exogenous tape.

Never award higher overall mastery to a recklessly risky strategy solely because of a lucky realized profit. Document hard caps/penalties for invalid actions as scenario rules. Capture scoring method/version in every RunResult.

## Fairness warning
When a player changes quoted prices, subsequent order-book state and fills can change. Seeded exogenous arrivals are held fixed for comparability, but outcomes are not a scientifically validated counterfactual of a real exchange. Show this limitation in analytics documentation.
