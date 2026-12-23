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

## Reference bots and benchmark comparison (TASK-6.3)
`src/features/benchmark/bots.ts` defines two reference bots that run on the real engine with the player's scenario version, seed, command delay and end time:
- **Fixed-spread bot:** every 10 s cancels and quotes 1 unit 4 ticks either side of the public price, ignoring inventory.
- **Inventory-aware bot:** the same spread, moved 1 tick against each unit held beyond its start, and no new buys (or sells) 4 units away from its start.
- A **no-action** run is the baseline.

A bot decides from the public player view at that moment only; it never receives the snapshot, the reveal or later events. Tests check that every event in its views is public or its own, that deciding again from a recorded view gives the same commands, and that ending the session early leaves every earlier decision unchanged (no future information).

**Counterfactual limits.** The exogenous tape (value path, news, when other traders act) is identical for the player and the bots, but other traders react to the book, so a bot's fills are not what the player's fills would have been. A benchmark says how simple rules fared on the same market, not what the player "should" have earned.

**Score vector (kept apart, never one number):** profit or loss, largest and time-weighted average distance from the starting units, and quote availability (share of the session with both a buy and a sell resting).

**Normalization across difficulty:** result position = (player - no action) / (better bot - no action), so 0 is doing nothing and 1 the better bot; it is reported as unavailable when the better bot beats doing nothing by less than 10 ticks of one unit, because the scale would magnify noise. Exposure is the largest distance from the starting units divided by the scenario's position limit; quote availability is already a share. Same version and seed give identical vectors; pinned in `src/test/benchmark-vectors.json`. On the pinned seed the bots lose money against doing nothing in most scenarios: market making is not a guaranteed profit.

## Diagnostics (TASK-6.4)
`src/features/analytics/diagnostics.ts` applies four fixed rules to the player's own orders, fills and rejections and the public price path. Each diagnosis lists the times of its evidence, links one lesson and states what it does not show; none claims a cause, and a rule without enough data stays silent.

| Pattern | Fires when | Lesson |
|---|---|---|
| Long-held position | at least max(3, half the position limit) units from the starting units without a break for 30 s or more | L09 Quote Skew |
| Many refused orders | 3 or more refused and at least 25% of orders sent | L14 (mostly risk-limit refusals) or L10 (mostly order errors) |
| Far-away prices | 5 or more limit orders, at least half 8+ ticks from the public price at placement, and at most 0.2 fills per order | L07 Spread Versus Fill Rate |
| Prices moving against fills | 5 or more fills measurable 10 s later, average -2 ticks or worse, and at least 60% against | L15 Adverse Selection |

Every rule has a trigger test and tests just below each threshold (false positives) in `diagnostics.test.ts`.

## Personal bests, achievements and streaks (TASK-7.3)
Computed in `src/features/history/achievements.ts` from the local run history only, and labelled on screen as local and not verified by any server. Only **complete** runs count: the session ran to its scheduled end (`endedAtMs` equals the scenario's session length) on a scenario this app knows. A session ended early is listed but never sets a best, earns an achievement or extends a streak.

- **Personal best:** the highest P&L per scenario id, scenario version and engine version (different versions are different markets); the earliest run keeps a tie.
- **Achievements**, each earned by its first qualifying complete run (shown with the day it finished and a link to its debrief): first full session; profit after fees; at least 5 fills while never more than 3 units from the start; at least 3 fills with no refused order; complete runs in 5 different scenarios; in every scenario; a daily challenge; the daily challenges of three consecutive UTC days.
- **Daily streak:** a UTC day counts when that day's challenge was finished to the end, whenever it was played. The current streak counts back from today, or from yesterday while today's challenge is not yet finished; a day without one resets it to 0. Missing a day costs nothing else (PLAYER_EXPERIENCE.md: no streak pressure).
- **Reset:** "Delete run history" on My progress (with confirmation) deletes the history, so bests, achievements and the streak go with it; saved replays are kept.

## Score principles
No universal arbitrary P&L-to-100 mapping. Each scenario defines explicit objectives, weights and minimum safety constraints, tuned against documented reference bots and seed fixtures. Suggested high-level dimensions (weights per scenario):
- pricing quality and quote competitiveness;
- liquidity/time-in-market;
- risk compliance and exposure;
- economic result compared with a baseline under the shared exogenous tape.

Never award higher overall mastery to a recklessly risky strategy solely because of a lucky realized profit. Document hard caps/penalties for invalid actions as scenario rules. Capture scoring method/version in every RunResult.

## Fairness warning
When a player changes quoted prices, subsequent order-book state and fills can change. Seeded exogenous arrivals are held fixed for comparability, but outcomes are not a scientifically validated counterfactual of a real exchange. Show this limitation in analytics documentation.
