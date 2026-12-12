# Scenario bible: authored levels and replay guarantees

Each scenario has a narrative hook, one primary concept, 2–3 visible constraints, deliberate event sequence, objective rubric, 2 baseline policies, test seed and instructor notes. All live events come from the simulation engine.

| ID | Title | Main mechanic | Success evidence | Failure lesson | Release |
|---|---|---|---|---|---|
| S01 | Your First Quote | First executable bid/ask | Valid two-sided quote and first fill | Spread alone is not realized profit | v1 |
| S02 | Tight or Wide? | Fill rate vs quote width | Compare two seeds/quotes | No fill is not necessarily an error | v1 |
| S03 | Inventory Trap | Reserve exposure and hedge via skew | Position remains within scenario limit | Winning spreads can lose to holding loss | v1 |
| S04 | Informed Customer | Adverse selection markout | Recognize adverse post-fill move | Customer flow can be asymmetric | v1 |
| S05 | Breaking News | Seeded information shock | Cancel/widen appropriately | Old prices become stale | v1 |
| S06 | Liquidity Drought | Sparse counterpart liquidity | Risk-aware quoting with patience | A market can be untradeable | v1 |
| S07 | Rival Market Maker | Price improvement + queue priority | Explain lost fill to rival | Same price does not mean same priority | v1 |
| S08 | Delayed Quotes | Virtual-time latency | Act before quotes become stale | Latency risk is not wall-clock lag | v1 |
| S09 | Volatility Storm | Regime and inventory risk | Avoid catastrophic drawdown | Wider spreads are not sufficient alone | v1 |
| S10 | Robustness Cup | Multiple common exogenous seeds | Stable risk-adjusted performance | Overfit single seed | v1 |

## After-v1 expansion pitches
S11 Opening Auction, S12 One-Sided Flow, S13 Flash Crash (synthetic), S14 Fee/Rebate Arbitrage Illusions, S15 Two-Asset Hedge, S16 Parameter Robustness Tournament. All must use approved domain semantics and be gated as future tasks.

## Required test table per scenario
- Schema validation and time bounds.
- Deterministic golden seed result with baseline bot and a no-action run.
- Legally executable order sequence; no fabricated fills.
- No unearned hidden information in UI.
- Scoring with at least one bad strategy and one reasonable strategy; targets may be qualitative unless validated.
- At least one post-game explanation backed by event IDs.

## Balance and player clarity
Do not engineer a guaranteed winning quote or promise profitable outcomes. Each scenario should make one concept visible while allowing imperfect outcomes. Document whether orders are pre-generated exogenously, whether competitor actions depend on player prices, and any inventory grant.
