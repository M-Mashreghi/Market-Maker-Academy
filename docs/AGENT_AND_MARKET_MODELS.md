# Agent models and market regimes

## Required agent classes
| Agent | Information scope | Action | Controls | Tests |
|---|---|---|---|---|
| Noise taker | Public quotes, own PRNG | Marketable buy/sell | Side bias, size dist, arrival rate | Seed/repeatability |
| Uninformed liquidity provider | Public book | Post/cancel limit orders | Quote distance, refresh | Queue fairness |
| Inventory-aware competitor | Public book + own position | Two-sided quotes with skew | Risk aversion, exposure target | Reservation and skew |
| Informed trader | Public book + authorized private signal | Aggressive or passive orders | Signal precision, latency | No private data leak |
| News/regime actor | System only | Shock public/fundamental state | Timing, magnitude, reveal policy | Event order, disclosure |

No agent bypasses matching rules. Agent orders use the same validation and accounting paths as player orders, with their own risk policies when applicable. Broker-like external connections are disallowed in v1.

## Market modes
**Classic:** stable fundamental value, balanced flow, one concept per round, trivial fees by default, small visible depth.

**Volatility Storm:** volatility regime switches (S09 version 2: steps of up to 2 ticks a second, 14 from 0:30, 2 again from 1:00), seeded public news, spreads and fills change. Player must decide when to widen, cancel or reduce exposure. The other traders do not change their parameters between regimes; only the fair value's pace does.

**Multi-Regime Tournament (S10):** three chapters in one session (quiet, headline, storm) scored separately in the debrief; scored only on the device, with no ranking against other players.

**Informed Flow:** designated customers have a signal about a stylized fair-value shift. Reveal private information only after the designated disclosure point; results may report negative post-fill markouts.

**Maker Competition:** rival submits and cancels quotes, may improve price and gain FIFO advantage. Player learns why price and queue position matter.

**Liquidity Drought:** limited depth and fewer counterpart orders; distinguish lack of fill from bad pricing.

**Latency Lab (later):** delayed player updates; choose deterministic latency scheduling rules, never depend on network RTT.

## Parameters and game balance
All probabilities and regimes are scenario data with explicit ranges. Use common random numbers across paired experiments only for **exogenous** processes. Benchmark results should carry a fairness disclaimer when endogenous order execution changes.

Since TASK-4.4 a scenario may override two parameters per agent group: `halfSpreadTicks` for market makers (how far from their reference price they quote) and `maxOrderQuantity` (the largest single order). Every other parameter stays the type default from `defaultParams` in `src/core/agents/agents.ts`. S06 Liquidity Drought uses this for a market maker that quotes 8 ticks away in at most 2 units.

## Explainability events
A diagnostic must point to event IDs, mark prices and timing window. Phrase causality carefully: “After your buy at t=50, the public midprice fell by 8 ticks over the next 10 virtual seconds,” not “the trader knew the market would fall” unless a documented private-signal agent explains that behavior.
